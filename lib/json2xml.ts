import js2xml from './js2xml.js';
import type { Element, ElementCompact, JS2XMLOptions } from './types.js';

export default function json2xml(json: string | Buffer | Element | ElementCompact, options?: JS2XMLOptions): string {
    const input = json instanceof Buffer ? json.toString() : json;
    if (typeof input !== 'string') {
        return js2xml(input, options);
    }
    let js: Element | ElementCompact;
    try {
        // oxlint-disable-next-line typescript/no-unsafe-assignment
        js = JSON.parse(input);
    } catch {
        throw new Error('The JSON structure is invalid');
    }
    return js2xml(js, options);
}
