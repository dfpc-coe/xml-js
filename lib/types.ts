export interface Attributes {
    [key: string]: string | number | undefined
}

export interface DeclarationAttributes {
    version?: string | number
    encoding?: string
    standalone?: 'yes' | 'no'
}

export interface ElementCompact {
    // oxlint-disable-next-line typescript/no-explicit-any
    [key: string]: any
    _declaration?: {
        _attributes?: DeclarationAttributes
    }
    _instruction?: {
        [key: string]: string
    }
    _attributes?: Attributes
    _cdata?: string
    _doctype?: string
    _comment?: string
    _text?: string | number
}

export interface Element {
    declaration?: {
        attributes?: DeclarationAttributes
    }
    instruction?: string
    attributes?: Attributes
    cdata?: string
    doctype?: string
    comment?: string
    text?: string | number | boolean
    type?: string
    name?: string
    elements?: Array<Element>
}

export interface IgnoreOptions {
    ignoreDeclaration?: boolean
    ignoreInstruction?: boolean
    ignoreAttributes?: boolean
    ignoreComment?: boolean
    ignoreCdata?: boolean
    ignoreDoctype?: boolean
    ignoreText?: boolean
}

export interface ChangingKeyNames {
    declarationKey?: string
    instructionKey?: string
    attributesKey?: string
    textKey?: string
    cdataKey?: string
    doctypeKey?: string
    commentKey?: string
    parentKey?: string
    typeKey?: string
    nameKey?: string
    elementsKey?: string
}

export interface XML2JSOptions extends ChangingKeyNames, IgnoreOptions {
    compact?: boolean
    trim?: boolean
    sanitize?: boolean
    nativeType?: boolean
    nativeTypeAttributes?: boolean
    addParent?: boolean
    alwaysArray?: boolean | Array<string>
    alwaysChildren?: boolean
    instructionHasAttributes?: boolean
    captureSpacesBetweenElements?: boolean
    doctypeFn?: (value: string, parentElement: object) => string;
    instructionFn?: (
        instructionValue: string,
        instructionName: string,
        parentElement: object
    ) => string;
    cdataFn?: (value: string, parentElement: object) => string;
    commentFn?: (value: string, parentElement: object) => string;
    textFn?: (value: string, parentElement: object) => string | number | boolean;
    instructionNameFn?: (
        instructionName: string,
        instructionValue: string,
        parentElement: object
    ) => string;
    elementNameFn?: (value: string, parentElement: object) => string;
    attributeNameFn?: (
        attributeName: string,
        attributeValue: string,
        parentElement: object
    ) => string;
    attributeValueFn?: (
        attributeValue: string,
        attributeName: string,
        parentElement: object
    ) => string | number | boolean;
    attributesFn?: (value: Attributes, parentElement: object) => Attributes;
}

export interface XML2JSONOptions extends XML2JSOptions {
    spaces?: number | string
}

export interface JS2XMLOptions extends ChangingKeyNames, IgnoreOptions {
    spaces?: number | string
    compact?: boolean
    indentText?: boolean
    indentCdata?: boolean
    indentAttributes?: boolean
    indentInstruction?: boolean
    fullTagEmptyElement?: boolean
    noQuotesForNativeAttributes?: boolean
    doctypeFn?: (value: string, currentElementName: string, currentElementObj: object) => string;
    instructionFn?: (
        instructionValue: string,
        instructionName: string,
        currentElementName: string,
        currentElementObj: object
    ) => string;
    cdataFn?: (value: string, currentElementName: string, currentElementObj: object) => string;
    commentFn?: (value: string, currentElementName: string, currentElementObj: object) => string;
    textFn?: (value: string, currentElementName: string, currentElementObj: object) => string;
    instructionNameFn?: (
        instructionName: string,
        instructionValue: string,
        currentElementName: string,
        currentElementObj: object
    ) => string;
    elementNameFn?: (value: string, currentElementObj: object) => string;
    attributeNameFn?: (
        attributeName: string,
        attributeValue: string,
        currentElementName: string,
        currentElementObj: object
    ) => string;
    attributeValueFn?: (
        attributeValue: string,
        attributeName: string,
        currentElementName: string,
        currentElementObj: object
    ) => string;
    attributesFn?: (value: Attributes, currentElementName: string, currentElementObj: object) => Attributes;
    fullTagEmptyElementFn?: (currentElementName: string, currentElementObj: object) => boolean;
}
