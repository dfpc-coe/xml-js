import { test } from 'node:test';
import assert from 'node:assert/strict';
import js2xml from '../lib/js2xml.js';

const trees: Array<unknown> = [
    {},
    { a: {} },
    { a: null, b: undefined, c: '' },
    { a: 'x &amp; y < z', b: 1, c: false },
    { a: { _attributes: { b: 'a & "b" <c>', n: 1, t: true, skip: null, also: undefined } } },
    { a: { _attributes: { 'xml:space': 'preserve' } } },
    { a: { _attributes: {}, _parent: {} } },
    { a: [{ _text: 'one' }, { _cdata: 'a ]]> b' }, 'two', 3, null] },
    { _declaration: { _attributes: { version: '1.0', encoding: 'utf-8' } }, a: {} },
    { _declaration: 'x', _doctype: 'a', _comment: [' one ', ' two '], a: {} },
    { _instruction: { go: 'there' }, a: { _instruction: [{ go: { _attributes: { to: 'there' } } }, { stay: '' }, 'x'] } },
    { '': { a: {} }, b: { '': 'x' } },
    { event: { _attributes: { uid: 'a' }, point: { _attributes: { lat: 1, lon: 2 } }, detail: { remarks: { _text: 'a\nb' }, link: [{ _attributes: { uid: 'b' } }, { _attributes: { uid: 'c' } }] } } },
    [{ a: {} }],
    'text',
    null
];

test('js2xml compact fast path matches the configurable serializer', () => {
    for (const tree of trees) {
        assert.equal(
            js2xml(tree as never, { compact: true }),
            js2xml(tree as never, { compact: true, spaces: 0 }),
            JSON.stringify(tree)
        );
    }
});
