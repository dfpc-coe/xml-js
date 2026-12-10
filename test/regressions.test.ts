import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as convert from '../index.js';

describe('Regressions:', function () {

  describe('xml2js', function () {

    it('passes the attribute value to attributeNameFn', function () {
      const seen: Array<Array<unknown>> = [];
      convert.xml2js('<a x="1" y="2"/>', {
        compact: true,
        attributeNameFn: function (name: string, value: unknown) {
          seen.push([name, value]);
          return name;
        }
      });
      assert.deepEqual(seen, [['x', '1'], ['y', '2']]);
    });

    it('keeps every attribute when attributeNameFn renames onto an existing name', function () {
      const js = convert.xml2js('<a x="1" y="2"/>', {
        compact: true,
        attributeNameFn: function (name: string) { return name === 'x' ? 'y' : 'z'; }
      });
      assert.deepEqual(js, { a: { _attributes: { y: '1', z: '2' } } });
    });

    it('does not confuse element names with Object.prototype members', function () {
      const js = convert.xml2js('<a><constructor>1</constructor><toString/><toString/><hasOwnProperty/></a>', { compact: true });
      assert.deepEqual(js, { a: { constructor: { _text: '1' }, toString: [{}, {}], hasOwnProperty: {} } });
    });

    it('stores a __proto__ element as an own property', function () {
      const js = convert.xml2js('<a><__proto__ q="1"><b/></__proto__></a>', { compact: true }) as convert.ElementCompact;
      assert.equal(Object.getPrototypeOf(js.a), Object.prototype);
      assert.deepEqual(Object.keys(js.a), ['__proto__']);
      assert.equal(js.a.b, undefined);
      assert.equal(convert.js2xml(js, { compact: true }), '<a><__proto__ q="1"><b/></__proto__></a>');
    });

    it('keeps an element named like the parent key', function () {
      assert.deepEqual(convert.xml2js('<a><_parent/><b/></a>', { compact: true }), { a: { _parent: {}, b: {} } });
    });

    it('leaves parsed elements with fast properties and no parent key', function () {
      const js = convert.xml2js('<a><b><c/></b></a>', { compact: true }) as convert.ElementCompact;
      assert.deepEqual(Object.keys(js.a.b), ['c']);
    });

    it('is re-entrant from callbacks', function () {
      const js = convert.xml2js('<a><b>1</b><c>2</c></a>', {
        compact: true,
        textFn: function (value: string) {
          convert.xml2js('<z><y>9</y></z>', { compact: true });
          return value;
        }
      });
      assert.deepEqual(js, { a: { b: { _text: '1' }, c: { _text: '2' } } });
    });

    it('recovers after a parse error', function () {
      assert.throws(function () { convert.xml2js('<a><b></a>', { compact: true }); });
      assert.deepEqual(convert.xml2js('<a/>', { compact: true }), { a: {} });
    });

    it('throws on input that ends before the root element is closed', function () {
      for (const xml of ['<a><b>', '<a x="1"', '<a><b/>', '<a><!-- c']) {
        assert.throws(function () { convert.xml2js(xml, { compact: true }); }, /Unclosed root tag|Unexpected end/);
        assert.throws(function () { convert.xml2js(xml); }, /Unclosed root tag|Unexpected end/);
      }
      assert.deepEqual(convert.xml2js('', { compact: true }), {});
      assert.deepEqual(convert.xml2js('<a/>\n<!-- c -->\n', { compact: true, ignoreComment: true }), { a: {} });
    });

    it('keeps empty declaration attributes', function () {
      const js = convert.xml2js('<?xml version="" encoding="utf-8"?><a/>', { compact: true });
      assert.deepEqual(js, { _declaration: { _attributes: { version: '', encoding: 'utf-8' } }, a: {} });
    });

    it('does not convert blank values to 0 with nativeType', function () {
      assert.deepEqual(
        convert.xml2js('<a x="" y=" " z="1"/>', { compact: true, nativeTypeAttributes: true }),
        { a: { _attributes: { x: '', y: ' ', z: 1 } } }
      );
      assert.deepEqual(
        convert.xml2js('<a> </a>', { compact: true, nativeType: true, captureSpacesBetweenElements: true }),
        { a: { _text: ' ' } }
      );
    });

  });

  describe('js2xml', function () {

    it('escapes every ]]> in cdata', function () {
      assert.equal(
        convert.js2xml({ a: { _cdata: 'x]]>y]]>z' } }, { compact: true }),
        '<a><![CDATA[x]]]]><![CDATA[>y]]]]><![CDATA[>z]]></a>'
      );
    });

    it('skips the parent key written by addParent', function () {
      const xml = '<a x="1"><b>t</b></a>';
      assert.equal(convert.js2xml(convert.xml2js(xml, { compact: true, addParent: true }), { compact: true }), xml);
      assert.equal(convert.js2xml(convert.xml2js(xml, { addParent: true })), xml);
    });

    it('honours typeKey, nameKey and elementsKey', function () {
      const xml = '<a x="1"><b>t</b><!--c--></a>';
      const options = { typeKey: '$type', nameKey: '$name', elementsKey: '$elements', spaces: 1 };
      const js = convert.xml2js(xml, options);
      assert.equal(convert.js2xml(js, options), '<a x="1">\n <b>t</b>\n <!--c-->\n</a>');
    });

    it('is re-entrant from callbacks', function () {
      const names: Array<unknown> = [];
      const xml = convert.js2xml({ a: { _attributes: { x: '1', y: '2' } } }, {
        compact: true,
        attributeValueFn: function (value: string, _key: string, elementName: string) {
          convert.js2xml({ z: {} }, { compact: true });
          names.push(elementName);
          return value;
        },
        attributeNameFn: function (name: string, _value: string, elementName: string) {
          names.push(elementName);
          return name;
        }
      });
      assert.equal(xml, '<a x="1" y="2"/>');
      assert.deepEqual(names, ['a', 'a', 'a', 'a']);
    });

  });

});
