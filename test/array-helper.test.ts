import { describe, it } from 'node:test';
import { expect } from './expect.js';
import * as helper from '../lib/array-helper.js';

describe('Testing array-helper.js:', function () {

  describe('Helpers:', function () {

    describe('isArray:', function () {

      it('Returns true for an array', function () {
        expect(helper.isArray([])).toBe(true);
        expect(helper.isArray(['one', 'two', 'three'])).toBe(true);
      });

      it('Returns false for none array values', function () {
        expect(helper.isArray({})).toBe(false);
        expect(helper.isArray('[]')).toBe(false);
      });

      it('Returns false for undefined values', function () {
        expect(helper.isArray(undefined)).toBe(false);
        expect(helper.isArray(null)).toBe(false);
      });

    });

  });

});
