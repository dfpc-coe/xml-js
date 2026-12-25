import * as helper from './options-helper.js';
import type { Callback } from './options-helper.js';
import type { Element, ElementCompact, JS2XMLOptions } from './types.js';

interface ResolvedOptions {
    ignoreDeclaration: boolean;
    ignoreInstruction: boolean;
    ignoreAttributes: boolean;
    ignoreText: boolean;
    ignoreComment: boolean;
    ignoreCdata: boolean;
    ignoreDoctype: boolean;
    compact: boolean;
    indentText: boolean;
    indentCdata: boolean;
    indentAttributes: boolean;
    indentInstruction: boolean;
    fullTagEmptyElement: boolean;
    noQuotesForNativeAttributes: boolean;
    spaces: string;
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
    fullTagEmptyElementFn: Callback | undefined;
}

let currentElement: unknown;
let currentElementName: unknown;

function validateOptions(userOptions: JS2XMLOptions | undefined): ResolvedOptions {
    const user = helper.copyOptions(userOptions);
    const compact = helper.flag(user.compact);
    const spaces = helper.spaces(user.spaces);

    return {
        ignoreDeclaration: helper.flag(user.ignoreDeclaration),
        ignoreInstruction: helper.flag(user.ignoreInstruction),
        ignoreAttributes: helper.flag(user.ignoreAttributes),
        ignoreText: helper.flag(user.ignoreText),
        ignoreComment: helper.flag(user.ignoreComment),
        ignoreCdata: helper.flag(user.ignoreCdata),
        ignoreDoctype: helper.flag(user.ignoreDoctype),
        compact,
        indentText: helper.flag(user.indentText),
        indentCdata: helper.flag(user.indentCdata),
        indentAttributes: helper.flag(user.indentAttributes),
        indentInstruction: helper.flag(user.indentInstruction),
        fullTagEmptyElement: helper.flag(user.fullTagEmptyElement),
        noQuotesForNativeAttributes: helper.flag(user.noQuotesForNativeAttributes),
        spaces: typeof spaces === 'number' ? ' '.repeat(spaces) : spaces,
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
        attributesFn: helper.callback(user.attributesFn),
        fullTagEmptyElementFn: helper.callback(user.fullTagEmptyElementFn)
    };
}

function hasLength(value: unknown): boolean {
    return (Array.isArray(value) || typeof value === 'string') && value.length > 0;
}

function preservesSpace(attributes: unknown): boolean {
    return helper.isObject(attributes) && attributes['xml:space'] === 'preserve';
}

function writeIndentation(options: ResolvedOptions, depth: number, firstLine?: boolean): string {
    return (!firstLine && options.spaces ? '\n' : '') + options.spaces.repeat(depth);
}

const WHITESPACE = /[\t\n\r]/;
const ATTRIBUTE_SPECIAL = /[&<>"\t\n\r]/;
const TEXT_SPECIAL = /[&<>\r]/;
const WHITESPACE_ALL = /[\t\n\r]/g;
const WHITESPACE_REFERENCES: Record<string, string> = { '\t': '&#9;', '\n': '&#10;', '\r': '&#13;' };

// A parser reads a literal tab or line break in an attribute value as a space
function attributeWhitespace(value: string): string {
    if (!WHITESPACE.test(value)) return value;
    return value.replaceAll(WHITESPACE_ALL, (char) => WHITESPACE_REFERENCES[char]);
}

// A parser reads a literal carriage return as a newline
function textWhitespace(value: string): string {
    return value.includes('\r') ? value.replaceAll('\r', '&#13;') : value;
}

function writeAttributes(input: unknown, options: ResolvedOptions, depth: number, references = true): string {
    if (options.ignoreAttributes) {
        return '';
    }
    const attributes = options.attributesFn ? options.attributesFn(input, currentElementName, currentElement) : input;
    if (!helper.isObject(attributes)) {
        return '';
    }
    const indent = helper.truthy(options.spaces) && options.indentAttributes;
    const result: Array<string> = [];
    for (const key of Object.keys(attributes)) {
        const value = attributes[key];
        if (value !== null && value !== undefined) {
            const quote = options.noQuotesForNativeAttributes && typeof value !== 'string' ? '' : '"';
            let attr = helper.str(value);
            if (ATTRIBUTE_SPECIAL.test(attr)) {
                // Desanitize first to avoid double sanitization
                attr = attr
                    .replaceAll('&amp;', '&')
                    .replaceAll('&', '&amp;')
                    .replaceAll('<', '&lt;')
                    .replaceAll('>', '&gt;')
                    .replaceAll('"', '&quot;');
                if (references) attr = attributeWhitespace(attr);
            }
            const attrName = options.attributeNameFn ? helper.str(options.attributeNameFn(key, attr, currentElementName, currentElement)) : key;
            const attrValue = options.attributeValueFn ? helper.str(options.attributeValueFn(attr, key, currentElementName, currentElement)) : attr;
            result.push(
                indent ? writeIndentation(options, depth + 1, false) : ' ',
                `${attrName}=${quote}${attrValue}${quote}`
            );
        }
    }
    if (indent && Object.keys(attributes).length > 0) {
        result.push(writeIndentation(options, depth, false));
    }
    return result.join('');
}

function writeDeclaration(declaration: unknown, options: ResolvedOptions, depth: number): string {
    currentElement = declaration;
    currentElementName = 'xml';
    if (options.ignoreDeclaration) {
        return '';
    }
    const attributes = helper.isObject(declaration) ? declaration[options.attributesKey] : undefined;
    return `<?xml${writeAttributes(attributes, options, depth, false)}?>`;
}

function writeInstruction(instruction: unknown, options: ResolvedOptions, depth: number): string {
    if (options.ignoreInstruction) {
        return '';
    }
    const key = helper.isObject(instruction) ? Object.keys(instruction)[0] : undefined;
    const body = helper.isObject(instruction) && key !== undefined ? instruction[key] : undefined;
    const instructionName = helper.str(options.instructionNameFn ? options.instructionNameFn(key, body, currentElementName, currentElement) : key);
    if (helper.isObject(body)) {
        currentElement = instruction;
        currentElementName = instructionName;
        return `<?${instructionName}${writeAttributes(body[options.attributesKey], options, depth, false)}?>`;
    }
    let instructionValue: unknown = helper.truthy(body) ? body : '';
    if (options.instructionFn) {
        instructionValue = options.instructionFn(instructionValue, key, currentElementName, currentElement);
    }
    return `<?${instructionName}${helper.truthy(instructionValue) ? ` ${helper.str(instructionValue)}` : ''}?>`;
}

function writeComment(comment: unknown, options: ResolvedOptions): string {
    if (options.ignoreComment) {
        return '';
    }
    return `<!--${helper.str(options.commentFn ? options.commentFn(comment, currentElementName, currentElement) : comment)}-->`;
}

function writeCdata(cdata: unknown, options: ResolvedOptions): string {
    if (options.ignoreCdata) {
        return '';
    }
    if (options.cdataFn) {
        return `<![CDATA[${helper.str(options.cdataFn(cdata, currentElementName, currentElement))}]]>`;
    }
    return `<![CDATA[${helper.str(cdata).replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
}

function writeDoctype(doctype: unknown, options: ResolvedOptions): string {
    if (options.ignoreDoctype) {
        return '';
    }
    return `<!DOCTYPE ${helper.str(options.doctypeFn ? options.doctypeFn(doctype, currentElementName, currentElement) : doctype)}>`;
}

function writeText(input: unknown, options: ResolvedOptions): string {
    if (options.ignoreText) return '';
    // Desanitize first to avoid double sanitization
    let text = helper.str(input);
    if (TEXT_SPECIAL.test(text)) {
        text = textWhitespace(text
            .replaceAll('&amp;', '&')
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;'));
    }
    return options.textFn ? helper.str(options.textFn(text, currentElementName, currentElement)) : text;
}

function hasContent(element: Record<string, unknown>, options: ResolvedOptions): boolean {
    const elements = element[options.elementsKey];
    if (!Array.isArray(elements)) {
        return false;
    }
    for (const child of elements) {
        const type: unknown = helper.isObject(child) ? child[options.typeKey] : undefined;
        if (type === 'text') {
            if (options.indentText) return true;
        } else if (type === 'cdata') {
            if (options.indentCdata) return true;
        } else if (type === 'instruction') {
            if (options.indentInstruction) return true;
        } else {
            return true;
        }
    }
    return false;
}

function writeElement(element: Record<string, unknown>, options: ResolvedOptions, depth: number): string {
    const name = element[options.nameKey];
    currentElement = element;
    currentElementName = name;
    const xml: Array<string> = [];
    const elementName = helper.str(options.elementNameFn ? options.elementNameFn(name, element) : name);
    xml.push(`<${elementName}`);
    const attributes = element[options.attributesKey];
    if (helper.truthy(attributes)) {
        xml.push(writeAttributes(attributes, options, depth));
    }
    const elements = element[options.elementsKey];
    let withClosingTag = hasLength(elements) || preservesSpace(attributes);
    if (!withClosingTag) {
        withClosingTag = options.fullTagEmptyElementFn
            ? helper.truthy(options.fullTagEmptyElementFn(name, element))
            : options.fullTagEmptyElement;
    }
    if (withClosingTag) {
        xml.push('>');
        if (Array.isArray(elements) && elements.length > 0) {
            xml.push(writeElements(elements, options, depth + 1));
            currentElement = element;
            currentElementName = name;
        }
        xml.push(
            options.spaces && hasContent(element, options) ? `\n${options.spaces.repeat(depth)}` : '',
            `</${elementName}>`
        );
    } else {
        xml.push('/>');
    }
    return xml.join('');
}

function writeElements(elements: Array<unknown>, options: ResolvedOptions, depth: number, firstLine?: boolean): string {
    let xml = '';
    for (const element of elements) {
        if (helper.isObject(element)) {
            const indent = writeIndentation(options, depth, firstLine && !xml);
            switch (element[options.typeKey]) {
                case 'element': xml += indent + writeElement(element, options, depth); break;
                case 'comment': xml += indent + writeComment(element[options.commentKey], options); break;
                case 'doctype': xml += indent + writeDoctype(element[options.doctypeKey], options); break;
                case 'cdata': xml += (options.indentCdata ? indent : '') + writeCdata(element[options.cdataKey], options); break;
                case 'text': xml += (options.indentText ? indent : '') + writeText(element[options.textKey], options); break;
                case 'instruction': {
                    const instruction = {
                        [helper.str(element[options.nameKey])]: helper.truthy(element[options.attributesKey]) ? element : element[options.instructionKey]
                    };
                    xml += (options.indentInstruction ? indent : '') + writeInstruction(instruction, options, depth);
                    break;
                }
                default: break;
            }
        }
    }
    return xml;
}

function hasContentCompact(element: unknown, options: ResolvedOptions, anyContent?: boolean): boolean {
    if (!helper.isObject(element)) {
        return false;
    }
    for (const key of Object.keys(element)) {
        if (key === options.textKey) {
            if (options.indentText || anyContent) return true;
        } else if (key === options.cdataKey) {
            if (options.indentCdata || anyContent) return true;
        } else if (key === options.instructionKey) {
            if (options.indentInstruction || anyContent) return true;
        } else if (key !== options.parentKey && key !== options.attributesKey) {
            return true;
        }
    }
    return false;
}

function writeElementCompact(element: unknown, name: string, options: ResolvedOptions, depth: number, indent?: boolean): string {
    currentElement = element;
    currentElementName = name;
    const elementName = helper.str(options.elementNameFn ? options.elementNameFn(name, element) : name);
    if (element === undefined || element === null || element === '') {
        const fullTag = helper.truthy(options.fullTagEmptyElementFn?.(name, element)) || options.fullTagEmptyElement;
        return fullTag ? `<${elementName}></${elementName}>` : `<${elementName}/>`;
    }
    const xml: Array<string> = [];
    if (name) {
        xml.push(`<${elementName}`);
        if (!helper.isObject(element)) {
            xml.push(`>${writeText(element, options)}</${elementName}>`);
            return xml.join('');
        }
        const attributes = element[options.attributesKey];
        if (helper.truthy(attributes)) {
            xml.push(writeAttributes(attributes, options, depth));
        }
        let withClosingTag = hasContentCompact(element, options, true) || preservesSpace(attributes);
        if (!withClosingTag) {
            withClosingTag = options.fullTagEmptyElementFn
                ? helper.truthy(options.fullTagEmptyElementFn(name, element))
                : options.fullTagEmptyElement;
        }
        if (withClosingTag) {
            xml.push('>');
        } else {
            xml.push('/>');
            return xml.join('');
        }
    }
    xml.push(writeElementsCompact(element, options, depth + 1, false));
    currentElement = element;
    currentElementName = name;
    if (name) {
        xml.push(`${indent ? writeIndentation(options, depth, false) : ''}</${elementName}>`);
    }
    return xml.join('');
}

function writeNodeCompact(node: unknown, key: string, options: ResolvedOptions, depth: number, firstLine: boolean | undefined): string {
    switch (key) {
        case options.declarationKey:
            return writeDeclaration(node, options, depth);
        case options.instructionKey:
            return (options.indentInstruction ? writeIndentation(options, depth, firstLine) : '') + writeInstruction(node, options, depth);
        case options.attributesKey:
        case options.parentKey:
            return '';
        case options.textKey:
            return (options.indentText ? writeIndentation(options, depth, firstLine) : '') + writeText(node, options);
        case options.cdataKey:
            return (options.indentCdata ? writeIndentation(options, depth, firstLine) : '') + writeCdata(node, options);
        case options.doctypeKey:
            return writeIndentation(options, depth, firstLine) + writeDoctype(node, options);
        case options.commentKey:
            return writeIndentation(options, depth, firstLine) + writeComment(node, options);
        default:
            return writeIndentation(options, depth, firstLine) + writeElementCompact(node, key, options, depth, hasContentCompact(node, options));
    }
}

function writeElementsCompact(element: unknown, options: ResolvedOptions, depth: number, isFirstLine?: boolean): string {
    if (!helper.isObject(element)) {
        return '';
    }
    let firstLine = isFirstLine;
    const xml: Array<string> = [];
    for (const key of Object.keys(element)) {
        const value = element[key];
        const nodes: Array<unknown> = Array.isArray(value) ? value : [value];
        for (const node of nodes) {
            if (key !== options.attributesKey && key !== options.parentKey) {
                xml.push(writeNodeCompact(node, key, options, depth, firstLine));
            }
            firstLine = firstLine && xml.length === 0;
        }
    }
    return xml.join('');
}


function fastAttributes(attributes: unknown, references = true): string {
    if (!helper.isObject(attributes)) return '';

    let xml = '';
    for (const key of Object.keys(attributes)) {
        const value = attributes[key];
        if (value === null || value === undefined) continue;

        let attr = helper.str(value);
        if (ATTRIBUTE_SPECIAL.test(attr)) {
            attr = attr
                .replaceAll('&amp;', '&')
                .replaceAll('&', '&amp;')
                .replaceAll('<', '&lt;')
                .replaceAll('>', '&gt;')
                .replaceAll('"', '&quot;');
            if (references) attr = attributeWhitespace(attr);
        }

        xml += ` ${key}="${attr}"`;
    }

    return xml;
}

function fastText(input: unknown): string {
    const text = helper.str(input);
    if (!TEXT_SPECIAL.test(text)) return text;

    return textWhitespace(text
        .replaceAll('&amp;', '&')
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;'));
}

function fastInstruction(instruction: unknown): string {
    const key = helper.isObject(instruction) ? Object.keys(instruction)[0] : undefined;
    const body = helper.isObject(instruction) && key !== undefined ? instruction[key] : undefined;
    const name = helper.str(key);

    if (helper.isObject(body)) return `<?${name}${fastAttributes(body._attributes, false)}?>`;

    return `<?${name}${helper.truthy(body) ? ` ${helper.str(body)}` : ''}?>`;
}

function fastHasContent(element: Record<string, unknown>): boolean {
    for (const key in element) {
        if (Object.hasOwn(element, key) && key !== '_parent' && key !== '_attributes') return true;
    }

    return false;
}

function fastElement(element: unknown, name: string): string {
    if (element === undefined || element === null || element === '') return `<${name}/>`;

    if (!name) return fastElements(element);

    if (!helper.isObject(element)) return `<${name}>${fastText(element)}</${name}>`;

    const attributes = element._attributes;
    const open = helper.truthy(attributes) ? `<${name}${fastAttributes(attributes)}` : `<${name}`;

    if (!fastHasContent(element) && !preservesSpace(attributes)) return `${open}/>`;

    return `${open}>${fastElements(element)}</${name}>`;
}

function fastNode(node: unknown, key: string): string {
    switch (key) {
        case '_declaration':
            return `<?xml${fastAttributes(helper.isObject(node) ? node._attributes : undefined, false)}?>`;
        case '_instruction':
            return fastInstruction(node);
        case '_text':
            return fastText(node);
        case '_cdata':
            return `<![CDATA[${helper.str(node).replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;
        case '_doctype':
            return `<!DOCTYPE ${helper.str(node)}>`;
        case '_comment':
            return `<!--${helper.str(node)}-->`;
        default:
            return fastElement(node, key);
    }
}

/**
 * Compact serializer used when no option other than `compact: true` is set
 */
function fastElements(element: unknown): string {
    if (!helper.isObject(element)) return '';

    let xml = '';
    for (const key of Object.keys(element)) {
        if (key === '_attributes' || key === '_parent') continue;

        const value = element[key];
        if (Array.isArray(value)) {
            for (const node of value) xml += fastNode(node, key);
        } else {
            xml += fastNode(value, key);
        }
    }

    return xml;
}

function isCompactOnly(userOptions: JS2XMLOptions | undefined): boolean {
    if (userOptions?.compact !== true) return false;

    let count = 0;
    for (const key in userOptions) {
        if (Object.hasOwn(userOptions, key)) count++;
    }

    return count === 1;
}

export default function js2xml(js: Element | ElementCompact, userOptions?: JS2XMLOptions): string {
    if (isCompactOnly(userOptions)) return fastElements(js);

    const previous = { currentElement, currentElementName };
    const options = validateOptions(userOptions);
    const root: unknown = js;
    const xml: Array<string> = [];
    try {
        currentElement = root;
        currentElementName = '_root_';
        if (options.compact) {
            xml.push(writeElementsCompact(root, options, 0, true));
        } else if (helper.isObject(root)) {
            if (helper.truthy(root[options.declarationKey])) {
                xml.push(writeDeclaration(root[options.declarationKey], options, 0));
            }
            const elements = root[options.elementsKey];
            if (Array.isArray(elements) && elements.length > 0) {
                xml.push(writeElements(elements, options, 0, xml.length === 0));
            }
        }
    } finally {
        ({ currentElement, currentElementName } = previous);
    }
    return xml.join('');
}
