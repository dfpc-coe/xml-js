// sax 2 follows the XML specification where sax 1 did not: it turns a tab or
// newline in an attribute value into a space and every carriage return into a
// newline. Writing those characters as references, or swapping them for a
// placeholder where references are not read, keeps the values as written.

const NEEDS_GUARD = /[\t\n\r]/;
const ATTRIBUTE_WHITESPACE = /[\t\n\r]/g;
const PLACEHOLDERS = ['\uE00D', '\uF8FD', '\uE7FD', '\uEFFD'];

const REFERENCES: Record<string, string> = {
    '\t': '&#9;',
    '\n': '&#10;',
    '\r': '&#13;'
};

function reference(char: string): string {
    return REFERENCES[char];
}

export interface Guarded {
    xml: string;
    /** Stands in for a carriage return inside a comment, CDATA section, instruction or doctype */
    placeholder: string | undefined;
}

function sectionEnd(xml: string, start: number): { end: number; raw: boolean } {
    if (xml.startsWith('<!--', start)) {
        const close = xml.indexOf('-->', start + 4);
        return { end: close === -1 ? xml.length : close + 3, raw: true };
    }

    if (xml.startsWith('<![CDATA[', start)) {
        const close = xml.indexOf(']]>', start + 9);
        return { end: close === -1 ? xml.length : close + 3, raw: true };
    }

    if (xml.startsWith('<?', start)) {
        const close = xml.indexOf('?>', start + 2);
        return { end: close === -1 ? xml.length : close + 2, raw: true };
    }

    if (xml.startsWith('<!', start)) {
        let depth = 0;
        for (let i = start + 2; i < xml.length; i++) {
            const char = xml[i];
            if (char === '[') depth++;
            else if (char === ']') depth--;
            else if (char === '>' && depth <= 0) return { end: i + 1, raw: true };
        }
        return { end: xml.length, raw: true };
    }

    return { end: -1, raw: false };
}

function guardTag(xml: string, start: number): { out: string; end: number } {
    let out = '';
    let copied = start;
    let i = start + 1;

    while (i < xml.length) {
        const char = xml[i];

        if (char === '>') return { out: out + xml.slice(copied, i + 1), end: i + 1 };

        if (char !== '"' && char !== "'") {
            i++;
            continue;
        }

        const close = xml.indexOf(char, i + 1);
        if (close === -1) break;

        const value = xml.slice(i + 1, close);
        if (NEEDS_GUARD.test(value)) {
            out += xml.slice(copied, i + 1) + value.replaceAll(ATTRIBUTE_WHITESPACE, reference);
            copied = close;
        }

        i = close + 1;
    }

    return { out: out + xml.slice(copied), end: xml.length };
}

/**
 * Rewrite white space that sax 2 would otherwise normalize
 */
export function guardWhitespace(xml: string): Guarded {
    if (!NEEDS_GUARD.test(xml)) return { xml, placeholder: undefined };

    const carriage = xml.includes('\r');
    const placeholder = carriage ? PLACEHOLDERS.find((char) => !xml.includes(char)) : undefined;

    let out = '';
    let used = false;
    let depth = 0;
    let i = 0;

    while (i < xml.length) {
        const open = xml.indexOf('<', i);
        const text = xml.slice(i, open === -1 ? xml.length : open);
        // A reference is not allowed outside the root element
        out += carriage && depth > 0 ? text.replaceAll('\r', '&#13;') : text;

        if (open === -1) break;

        const section = sectionEnd(xml, open);
        if (section.raw) {
            const raw = xml.slice(open, section.end);
            if (carriage && placeholder !== undefined && raw.includes('\r')) {
                out += raw.replaceAll('\r', placeholder);
                used = true;
            } else {
                out += raw;
            }
            i = section.end;
            continue;
        }

        const tag = guardTag(xml, open);
        out += tag.out;
        i = tag.end;

        if (xml[open + 1] === '/') depth--;
        else if (xml[tag.end - 2] !== '/') depth++;
    }

    return { xml: out, placeholder: used ? placeholder : undefined };
}

// Input sax 1 accepted that sax 2 reports as an error. The parser carries on
// after each of them and produces what sax 1 produced.
const TOLERATED = [
    'Duplicate attribute',
    'More than one root tag',
    'Empty document',
    'CDATA section outside of root node',
    'XML declaration not at the start of the document',
    'Invalid XML declaration'
];

export function isTolerated(error: Error): boolean {
    return TOLERATED.some((message) => error.message.startsWith(message));
}
