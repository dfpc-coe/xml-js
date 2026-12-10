import { describe, it } from 'node:test';
import { expect } from './expect.js';
import * as helper from '../lib/options-helper.js';

describe('Testing options.js:', function () {

  describe('Helpers:', function () {

    describe('Copy options:', function () {

      it('Copy unprovided options', function () {
        expect(helper.copyOptions()).toEqual({});
      });

      it('Copy provided options', function () {
        const options = {ignoreText: true, textKey: true};
        const copy = helper.copyOptions(options);
        expect(copy).toEqual(options);
        expect(copy === options).toBe(false);
      });

    });

    describe('Resolve flag:', function () {

      it('Missing flag', function () {
        expect(helper.flag(undefined)).toBe(false);
      });

      it('Existing flag, not boolean', function () {
        expect(helper.flag(123)).toBe(false);
      });

      it('Existing flag', function () {
        expect(helper.flag(true)).toBe(true);
      });

    });

    describe('Resolve key name:', function () {

      it('Missing key', function () {
        expect(helper.keyName(undefined, 'foo', false)).toBe('foo');
      });

      it('Missing key, compact', function () {
        expect(helper.keyName(undefined, 'foo', true)).toBe('_foo');
      });

      it('Existing key, not string', function () {
        expect(helper.keyName(123, 'foo', false)).toBe('foo');
      });

      it('Existing key, string', function () {
        expect(helper.keyName('baa', 'foo', true)).toBe('baa');
      });

    });

    describe('Resolve spaces:', function () {

      it('Missing spaces', function () {
        expect(helper.spaces(undefined)).toBe(0);
      });

      it('Spaces, not number or string', function () {
        expect(helper.spaces(true)).toBe(0);
      });

      it('Spaces, number or string', function () {
        expect(helper.spaces(4)).toBe(4);
        expect(helper.spaces('\t')).toBe('\t');
      });

    });

    describe('Resolve alwaysArray:', function () {

      it('Missing alwaysArray', function () {
        expect(helper.alwaysArray(undefined)).toBe(false);
      });

      it('alwaysArray, boolean or array', function () {
        expect(helper.alwaysArray(true)).toBe(true);
        expect(helper.alwaysArray(['a'])).toEqual(['a']);
      });

    });

    describe('Resolve callback:', function () {

      it('Not a function', function () {
        expect(helper.callback(undefined)).toBe(undefined);
        expect(helper.callback('fn')).toBe(undefined);
      });

      it('Function', function () {
        expect(helper.callback(describe)).toBe(describe);
      });

    });

  });

});
