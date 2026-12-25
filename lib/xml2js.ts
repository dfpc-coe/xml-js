import { parser as saxParser } from 'sax';
import type { SAXParser, Tag } from 'sax';
import { guardWhitespace, isTolerated } from './compat.js';
import * as helper from './options-helper.js';
import type { Callback, Dict } from './options-helper.js';
import type { Element, ElementCompact, XML2JSOptions } from './types.js';

type FieldType = 'text' | 'comment' | 'cdata' | 'doctype';

interface ResolvedOptions {
    ignoreDeclaration: boolean;
    ignoreInstruction: boolean;
    ignoreAttributes: boolean;
    ignoreText: boolean;
    ignoreComment: boolean;
    ignoreCdata: boolean;
    ignoreDoctype: boolean;
    compact: boolean;
    alwaysChildren: boolean;
    addParent: boolean;
    trim: boolean;
    nativeType: boolean;
    nativeTypeAttributes: boolean;
    sanitize: boolean;
    instructionHasAttributes: boolean;
    captureSpacesBetweenElements: boolean;
    alwaysArray: boolean | Array<unknown>;
    declarationKey: string;
    instructionKey: string;
    attributesKey: string;
    textKey: string;
    commentKey: string;
    cdataKey: string;
    doctypeKey: string;
    typeKey: string;
    nameKey: string;
    elementsKey: string;
    parentKey: string;
    doctypeFn: Callback | undefined;
    instructionFn: Callback | undefined;
    cdataFn: Callback | undefined;
    commentFn: Callback | undefined;
    textFn: Callback | undefined;
    instructionNameFn: Callback | undefined;
    elementNameFn: Callback | undefined;
    attributeNameFn: Callback | undefined;
    attributeValueFn: Callback | undefined;
    attributesFn: Callback | undefined;
}

let options: ResolvedOptions;
let currentElement: Dict;
let parents: Array<Dict> = [];
let failure: Error | undefined;
let active: SAXParser | undefined;
let placeholder: string | undefined;

function validateOptions(userOptions: XML2JSOptions | undefined): ResolvedOptions {
    const user = helper.copyOptions(userOptions);
    const compact = helper.flag(user.compact);

    return {
        ignoreDeclaration: helper.flag(user.ignoreDeclaration),
        ignoreInstruction: helper.flag(user.ignoreInstruction),
        ignoreAttributes: helper.flag(user.ignoreAttributes),
        ignoreText: helper.flag(user.ignoreText),
        ignoreComment: helper.flag(user.ignoreComment),
        ignoreCdata: helper.flag(user.ignoreCdata),
        ignoreDoctype: helper.flag(user.ignoreDoctype),
        compact,
        alwaysChildren: helper.flag(user.alwaysChildren),
        addParent: helper.flag(user.addParent),
        trim: helper.flag(user.trim),
        nativeType: helper.flag(user.nativeType),
        nativeTypeAttributes: helper.flag(user.nativeTypeAttributes),
        sanitize: helper.flag(user.sanitize),
        instructionHasAttributes: helper.flag(user.instructionHasAttributes),
        captureSpacesBetweenElements: helper.flag(user.captureSpacesBetweenElements),
        alwaysArray: helper.alwaysArray(user.alwaysArray),
        declarationKey: helper.keyName(user.declarationKey, 'declaration', compact),
        instructionKey: helper.keyName(user.instructionKey, 'instruction', compact),
        attributesKey: helper.keyName(user.attributesKey, 'attributes', compact),
        textKey: helper.keyName(user.textKey, 'text', compact),
        commentKey: helper.keyName(user.commentKey, 'comment', compact),
        cdataKey: helper.keyName(user.cdataKey, 'cdata', compact),
        doctypeKey: helper.keyName(user.doctypeKey, 'doctype', compact),
        typeKey: helper.keyName(user.typeKey, 'type', compact),
        nameKey: helper.keyName(user.nameKey, 'name', compact),
        elementsKey: helper.keyName(user.elementsKey, 'elements', compact),
        parentKey: helper.keyName(user.parentKey, 'parent', compact),
        doctypeFn: helper.callback(user.doctypeFn),
        instructionFn: helper.callback(user.instructionFn),
        cdataFn: helper.callback(user.cdataFn),
        commentFn: helper.callback(user.commentFn),
        textFn: helper.callback(user.textFn),
        instructionNameFn: helper.callback(user.instructionNameFn),
        elementNameFn: helper.callback(user.elementNameFn),
        attributeNameFn: helper.callback(user.attributeNameFn),
        attributeValueFn: helper.callback(user.attributeValueFn),
        attributesFn: helper.callback(user.attributesFn)
    };
}

function nativeType(value: string): string | number | boolean {
    const nValue = Number(value);
    if (!Number.isNaN(nValue) && value.trim() !== '') {
        return nValue;
    }
    const bValue = value.toLowerCase();
    if (bValue === 'true') {
        return true;
    } else if (bValue === 'false') {
        return false;
    }
    return value;
}

function setKey(target: Dict, key: string, value: unknown): void {
    if (key === '__proto__') {
        Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
    } else {
        target[key] = value;
    }
}

function isAlwaysArray(name: string): boolean {
    return Array.isArray(options.alwaysArray) ? options.alwaysArray.includes(name) : options.alwaysArray;
}

function prepareCompactField(key: string): void {
    if (!helper.truthy(currentElement[key]) && isAlwaysArray(key)) {
        currentElement[key] = [];
    }
    if (helper.truthy(currentElement[key]) && !Array.isArray(currentElement[key])) {
        currentElement[key] = [currentElement[key]];
    }
}

function setCompactField(key: string, value: unknown): void {
    const existing = currentElement[key];
    if (Array.isArray(existing)) {
        existing.push(value);
    } else {
        currentElement[key] = value;
    }
}

function prepareElements(): void {
    if (!helper.truthy(currentElement[options.elementsKey])) {
        currentElement[options.elementsKey] = [];
    }
}

function pushElement(element: Dict): void {
    if (options.addParent) {
        element[options.parentKey] = currentElement;
    }
    const elements = currentElement[options.elementsKey];
    if (Array.isArray(elements)) {
        elements.push(element);
    }
}

function addField(type: FieldType, input: unknown): void {
    const fn = options[`${type}Fn`];
    const key = options[`${type}Key`];
    if (options.compact) {
        prepareCompactField(key);
        setCompactField(key, fn && typeof input === 'string' ? fn(input, currentElement) : input);
    } else {
        prepareElements();
        pushElement({
            [options.typeKey]: type,
            [key]: fn ? fn(input, currentElement) : input
        });
    }
}

function addInstruction(name: string, input: unknown): void {
    const { instructionFn, instructionNameFn } = options;
    const value: Dict = { [name]: input };
    if (options.compact) {
        prepareCompactField(options.instructionKey);
        if (instructionFn) {
            value[name] = instructionFn(input, name, currentElement);
        } else if (instructionNameFn) {
            delete value[name];
            value[helper.str(instructionNameFn(name, input, currentElement))] = input;
        }
        setCompactField(options.instructionKey, value);
        return;
    }

    prepareElements();
    const element: Dict = {
        [options.typeKey]: 'instruction',
        [options.nameKey]: instructionNameFn ? instructionNameFn(name, value, currentElement) : name
    };
    if (options.instructionHasAttributes) {
        const attributes = helper.isObject(input) ? input[options.attributesKey] : undefined;
        element[options.attributesKey] = instructionFn ? instructionFn(attributes, name, currentElement) : attributes;
    } else {
        if (instructionFn) {
            value[name] = instructionFn(input, name, currentElement);
        }
        element[options.instructionKey] = value[name];
    }
    pushElement(element);
}

function manipulateAttributes(input: unknown): unknown {
    let attributes = input;
    if (options.attributesFn && helper.truthy(attributes)) {
        attributes = options.attributesFn(attributes, currentElement);
    }
    if (!(options.trim || options.attributeValueFn || options.attributeNameFn || options.nativeTypeAttributes) || !helper.isObject(attributes)) {
        return attributes;
    }
    const renamed: Dict = {};
    for (const key of Object.keys(attributes)) {
        let value = attributes[key];
        if (options.trim && typeof value === 'string') value = value.trim();
        if (options.nativeTypeAttributes && typeof value === 'string') value = nativeType(value);
        if (options.attributeValueFn) value = options.attributeValueFn(value, key, currentElement);
        if (options.attributeNameFn) {
            setKey(renamed, helper.str(options.attributeNameFn(key, value, currentElement)), value);
        } else {
            attributes[key] = value;
        }
    }
    return options.attributeNameFn ? renamed : attributes;
}

function onInstruction(raw: { name: string; body: string }): void {
    const instruction = { name: raw.name, body: restore(raw.body) };
    let attributes: unknown = {};
    if (instruction.body && (instruction.name.toLowerCase() === 'xml' || options.instructionHasAttributes)) {
        const parsed: Dict = {};
        const attrsRegExp = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|(\w+))\s*/g;
        let match = attrsRegExp.exec(instruction.body);
        while (match !== null) {
            parsed[match[1]] = match[2] ?? match[3] ?? match[4];
            match = attrsRegExp.exec(instruction.body);
        }
        attributes = manipulateAttributes(parsed);
    }
    const hasAttributes = helper.isObject(attributes) && Object.keys(attributes).length > 0;
    if (instruction.name.toLowerCase() === 'xml') {
        if (options.ignoreDeclaration) {
            return;
        }
        const declaration: Dict = {};
        if (hasAttributes) {
            declaration[options.attributesKey] = attributes;
        }
        if (options.addParent) {
            declaration[options.parentKey] = currentElement;
        }
        currentElement[options.declarationKey] = declaration;
    } else {
        if (options.ignoreInstruction) {
            return;
        }
        if (options.instructionHasAttributes && hasAttributes) {
            addInstruction(instruction.name, { [options.attributesKey]: attributes });
        } else {
            addInstruction(instruction.name, options.trim ? instruction.body.trim() : instruction.body);
        }
    }
}

function onStartElement(tag: Pick<Tag, 'name' | 'attributes'>): void {
    const attributes = manipulateAttributes(tag.attributes);
    const name = options.elementNameFn ? helper.str(options.elementNameFn(tag.name, currentElement)) : tag.name;
    const hasAttributes = !options.ignoreAttributes && helper.isObject(attributes) && Object.keys(attributes).length > 0;
    const element: Dict = {};
    if (options.compact) {
        if (hasAttributes) {
            element[options.attributesKey] = { ...attributes };
        }
        const owned = Object.hasOwn(currentElement, name);
        let existing: unknown = owned ? currentElement[name] : undefined;
        if (!owned && isAlwaysArray(name)) {
            existing = [];
            setKey(currentElement, name, existing);
        } else if (helper.truthy(existing) && !Array.isArray(existing)) {
            existing = [existing];
            setKey(currentElement, name, existing);
        }
        if (Array.isArray(existing)) {
            existing.push(element);
        } else {
            setKey(currentElement, name, element);
        }
    } else {
        if (!helper.truthy(currentElement[options.elementsKey])) {
            currentElement[options.elementsKey] = [];
        }
        element[options.typeKey] = 'element';
        element[options.nameKey] = name;
        if (hasAttributes) {
            element[options.attributesKey] = attributes;
        }
        if (options.alwaysChildren) {
            element[options.elementsKey] = [];
        }
        const elements = currentElement[options.elementsKey];
        if (Array.isArray(elements)) {
            elements.push(element);
        }
    }
    if (options.addParent) {
        element[options.parentKey] = currentElement;
    }
    parents.push(currentElement);
    currentElement = element;
}

function onText(input: string): void {
    if (options.ignoreText) {
        return;
    }
    if (!input.trim() && !options.captureSpacesBetweenElements) {
        return;
    }
    let text: string | number | boolean = options.trim ? input.trim() : input;
    if (options.nativeType) {
        text = nativeType(text);
    }
    if (options.sanitize && typeof text === 'string') {
        text = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    }
    addField('text', text);
}

function onComment(comment: string): void {
    if (options.ignoreComment) {
        return;
    }
    const restored = restore(comment);
    addField('comment', options.trim ? restored.trim() : restored);
}

function onEndElement(): void {
    const parentElement = parents.pop();
    if (parentElement) {
        currentElement = parentElement;
    }
}

function onCdata(cdata: string): void {
    if (options.ignoreCdata) {
        return;
    }
    const restored = restore(cdata);
    addField('cdata', options.trim ? restored.trim() : restored);
}

function onDoctype(input: string): void {
    if (options.ignoreDoctype) {
        return;
    }
    const doctype = restore(input).replace(/^ /, '');
    addField('doctype', options.trim ? doctype.trim() : doctype);
}

function restore(input: string): string {
    return placeholder === undefined ? input : input.replaceAll(placeholder, '\r');
}

function onError(error: Error): void {
    if (isTolerated(error)) {
        if (active) active.error = null;
        return;
    }

    failure ??= error;
}

function closeError(): Error | undefined {
    return failure;
}

export default function xml2js(xml: string, userOptions?: XML2JSOptions): Element | ElementCompact {
    const previous = { options, currentElement, parents, failure, active, placeholder };
    const result: Dict = {};

    try {
        const parser = saxParser(true, {});
        const guarded = guardWhitespace(xml);
        active = parser;
        placeholder = guarded.placeholder;
        currentElement = result;
        parents = [];
        failure = undefined;
        options = validateOptions(userOptions);

        parser.onopentag = onStartElement;
        parser.ontext = onText;
        parser.oncomment = onComment;
        parser.onclosetag = onEndElement;
        parser.onerror = onError;
        parser.oncdata = onCdata;
        parser.ondoctype = onDoctype;
        parser.onprocessinginstruction = onInstruction;

        parser.write(guarded.xml).close();

        // sax reports errors raised while closing (unclosed tags) without throwing
        const error = closeError();
        if (error) {
            throw error;
        }

        if (helper.truthy(result[options.elementsKey])) {
            const temp = result[options.elementsKey];
            delete result[options.elementsKey];
            result[options.elementsKey] = temp;
            delete result.text;
        }
    } finally {
        ({ options, currentElement, parents, failure, active, placeholder } = previous);
    }

    return result;
}
