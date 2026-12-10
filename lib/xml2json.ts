import * as helper from './options-helper.js';
import xml2js from './xml2js.js';
import type { XML2JSONOptions } from './types.js';

export default function xml2json(xml: string, userOptions?: XML2JSONOptions): string {
    const options = helper.copyOptions(userOptions);
    const spaces = helper.spaces(options.spaces);
    const js = xml2js(xml, options);
    const parentKey = helper.truthy(options.compact) ? '_parent' : 'parent';
    const json = helper.truthy(options.addParent)
        ? JSON.stringify(js, (k, v: unknown) => k === parentKey ? '_' : v, spaces)
        : JSON.stringify(js, null, spaces);
    return json.replaceAll(' ', String.raw` `).replaceAll(' ', String.raw` `);
}
