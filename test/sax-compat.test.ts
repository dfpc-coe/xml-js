import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as baseline from 'xml-js-baseline';
import * as convert from '../index.js';
import type { XML2JSOptions } from '../lib/types.js';

// xml-js-baseline is the last release built on sax 1. Parsing must not change.

const events = JSON.parse(fs.readFileSync(new URL('./fixtures/cot-events.json', import.meta.url), 'utf8')) as Array<string>;

const optionSets: Array<XML2JSOptions> = [
    { compact: true },
    { compact: false },
    { compact: true, trim: true, captureSpacesBetweenElements: true }
];

type Outcome = { ok: true; value: string } | { ok: false };

function outcome(lib: { xml2js: (xml: string, options?: XML2JSOptions) => unknown }, xml: string, options: XML2JSOptions): Outcome {
    try {
        return { ok: true, value: JSON.stringify(lib.xml2js(xml, options)) };
    } catch {
        return { ok: false };
    }
}

function same(xml: string): void {
    for (const options of optionSets) {
        assert.deepEqual(outcome(convert, xml, options), outcome(baseline, xml, options), JSON.stringify(xml.slice(0, 200)));
    }
}

const wrap = (inner: string): string => `<event version="2.0" uid="a" type="a-f-G"><detail>${inner}</detail></event>`;

const edges: Array<string> = [
    wrap('<contact callsign="A & B"/>'),
    wrap('<remarks>AT&T</remarks>'),
    wrap('<remarks>a&nbsp;b</remarks>'),
    wrap('<contact callsign="a<b"/>'),
    wrap('<contact callsign="a" callsign="b"/>'),
    wrap('<contact callsign=a/>'),
    wrap("<contact callsign='a'/>"),
    wrap('<remarks2 text="line1\nline2"/>'),
    wrap('<remarks2 text="a\tb"/>'),
    wrap('<remarks2 text="a\r\nb"/>'),
    wrap('<remarks2 text="a\rb" other=\'c\r\nd\'/>'),
    wrap('<remarks>a\r\nb</remarks>'),
    wrap('<remarks>a\rb</remarks>'),
    wrap('<remarks2\r\n\ttext="a"\r\n/>'),
    wrap('<remarks2 text="a&#10;b&#13;c&#9;d"/>'),
    wrap('<remarks>a&#13;b</remarks>'),
    wrap('<remarks><![CDATA[a\r\nb <c> & d]]></remarks>'),
    wrap('<!-- a\r\nb --><remarks>a</remarks>'),
    wrap('<?go a\r\nb?><remarks>a</remarks>'),
    wrap('<remarks>a\u0001b</remarks>'),
    wrap('<remarks>fire \u{1F525} \uE00D</remarks>'),
    wrap('<ns:thing ns:a="1" xmlns:ns="urn:x"/>'),
    wrap('<remarks>a ]]> b</remarks>'),
    wrap('<remarks>a<b/>c</remarks>'),
    wrap('<remarks>&apos;&quot;&lt;&gt;&#x1F525;&#X41;&AMP;</remarks>'),
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${wrap('')}`,
    `\r\n<?xml version="1.0" encoding="UTF-8"?>\r\n${wrap('')}\r\n`,
    `<?xml version="1.0" encoding="UTF 8"?>${wrap('')}`,
    `\uFEFF${wrap('')}`,
    `<!DOCTYPE event [\r\n<!ENTITY x "y">\r\n]>${wrap('')}`,
    `junk${wrap('')}`,
    `${wrap('')}junk`,
    wrap('') + wrap(''),
    '<event version="2.0"><Detail></detail></event>',
    '<event version="2.0"><detail>',
    '<event',
    '',
    '  \r\n',
    '<event/>'
];

describe('sax 2 parses as sax 1 did:', function () {

    it('CoT events', function () {
        assert.ok(events.length > 50);
        for (const event of events) same(event);
    });

    it('edge cases', function () {
        for (const edge of edges) same(edge);
    });

    it('mutated CoT events', function () {
        let seed = 42;
        const random = (): number => {
            seed = (seed * 1103515245 + 12345) & 0x7fffffff;
            return seed / 0x7fffffff;
        };
        const pick = <T>(list: Array<T>): T => list[Math.floor(random() * list.length)];

        const junk = ['<', '>', '&', '"', "'", '/', '=', ' ', '\n', '\r', '\r\n', '\t', '&amp;', '&#x41;', '&#13;', '&nbsp;', '&eacute;', '&bogus;', '&#1;', '<!--', '-->', '<![CDATA[', ']]>', '<?', '?>', '<?xml version="1.0"?>', '<!DOCTYPE a>', 'a', '\u00E9', '\u{1F525}', ' a="1\n2"', " b='x\ty'", '\uE00D'];

        for (let i = 0; i < 20_000; i++) {
            let xml = pick(events);
            const edits = 1 + Math.floor(random() * 3);
            for (let j = 0; j < edits; j++) {
                const at = Math.floor(random() * xml.length);
                const kind = random();
                if (kind < 0.5) xml = xml.slice(0, at) + pick(junk) + xml.slice(at);
                else if (kind < 0.8) xml = xml.slice(0, at) + xml.slice(at + 1 + Math.floor(random() * 3));
                else xml = xml.slice(0, at) + xml.slice(at, at + 20) + xml.slice(at);
            }
            same(xml);
        }
    });

    it('a CDATA section outside the root is still accepted', function () {
        assert.deepEqual(convert.xml2js('<![CDATA[ a ]]>', { compact: true }), { _cdata: ' a ' });
    });

});

describe('white space survives a round trip:', function () {

    const tree = { a: { _attributes: { b: 'one\ntwo\tthree\r\nfour\rfive' }, c: { _text: 'six\r\nseven\reight\nnine\tten' } } };

    it('is written as character references', function () {
        assert.equal(
            convert.js2xml(tree, { compact: true }),
            '<a b="one&#10;two&#9;three&#13;&#10;four&#13;five"><c>six&#13;\nseven&#13;eight\nnine\tten</c></a>'
        );
    });

    it('compact', function () {
        assert.deepEqual(convert.xml2js(convert.js2xml(tree, { compact: true }), { compact: true }), tree);
    });

    it('non-compact & indented', function () {
        const xml = convert.js2xml(tree, { compact: true, spaces: 2 });
        assert.deepEqual(convert.xml2js(xml, { compact: true }), tree);
    });

    it('is read by the sax 1 release as well', function () {
        assert.deepEqual(baseline.xml2js(convert.js2xml(tree, { compact: true }), { compact: true }), tree);
    });

});
