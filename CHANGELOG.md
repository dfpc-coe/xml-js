# CHANGELOG

## Emoji Cheatsheet
- :pencil2: doc updates
- :bug: when fixing a bug
- :rocket: when making general improvements
- :white_check_mark: when adding tests
- :arrow_up: when upgrading dependencies
- :tada: when adding new features

### Pending

### v3.1.0

- :arrow_up: Update `sax` to v2, around 3x faster parsing. Input is first rewritten so that sax 2 returns what sax 1 returned: tabs, newlines & carriage returns in attribute values, and carriage returns in text, comments, CDATA sections, instructions & doctypes, are kept as written. Duplicate attributes, more than one root element, an empty document, an XML declaration after leading white space or with an unusual encoding name, and a CDATA section outside the root element are still accepted
- :bug: `js2xml()` writes a tab, newline or carriage return in an attribute value, and a carriage return in text, as a character reference. Written literally, an XML parser reads them back as a space or a newline
- :white_check_mark: `test/sax-compat.test.ts` parses CoT events, edge cases & 20,000 mutated events with this build and with the last sax 1 release (`xml-js-baseline`) and fails on any difference. `npm run bench` compares their speed
- :rocket: `js2xml()` with `{ compact: true }` as its only option serializes through a dedicated path, around 3x faster with identical output
- :arrow_up: Build & document with TypeScript 7 alone, replacing `typedoc` with `typedoc-ts7`

### v3.0.0

- :rocket: Replace ESLint with strict type-aware `oxlint` and build with TypeScript 7
- :rocket: Type the library internals (no `any`) and export `XML2JSOptions`, `XML2JSONOptions` & `JS2XMLOptions`; callback option types now declare the value they return
- :bug: `xml2js` no longer throws when `nativeType` and `sanitize` are both set and a text node is numeric
- :bug: `js2xml` skips non-compact elements with an unknown `type` instead of writing `undefined` into the output
- :bug: `xml2js` throws when the input ends before the root element is closed, instead of returning a partial tree whose open elements kept a circular parent reference
- :bug: `xml2js` tracks open elements on a stack instead of a temporary parent key, so an element named like `parentKey` is no longer dropped and results keep fast properties (parse is 20-30% faster)
- :bug: `xml2js` no longer confuses element names with `Object.prototype` members (`constructor`, `toString`, ...) and stores a `__proto__` element as an own property instead of replacing the parent's prototype
- :bug: `xml2js` passes the attribute value to `attributeNameFn` and no longer loses an attribute when the callback renames one onto an existing name
- :bug: `xml2js` keeps empty attribute values in the declaration & instructions (`<?xml version=""?>`)
- :bug: `nativeType` & `nativeTypeAttributes` no longer turn empty or whitespace-only values into `0`
- :bug: `xml2js` & `js2xml` can be called from inside their own callbacks and no longer retain the last parsed tree
- :bug: `js2xml` escapes every `]]>` in a CDATA section, not only the first
- :bug: `js2xml` defaults `parentKey`, so compact output of `addParent` serialises instead of overflowing the stack
- :bug: `js2xml` honours `typeKey`, `nameKey` & `elementsKey` in non-compact mode

### v2.0.4

- :bug: Avoid circular Error

### v2.0.3

- :bug: Resync Version

### v2.0.1

- :bug: Fully escape XML special characters (`&`, `<`, `>`, `"`) in attribute values during `js2xml` serialization; previously only `"` was escaped, so an unescaped `&`/`<` produced malformed XML
- :white_check_mark: Add attribute value encoding tests (including a round-trip and a no-double-escape case)

### v2.0.0

- :rocket: Modernize the codebase to TypeScript + ESM (matches the `node-cot` / `node-safeurl` house style)
- :rocket: Replace the Webpack/Babel build with `tsc` emitting `dist/`
- :white_check_mark: Port the test suite to `node:test` + `tsx` with `c8` coverage
- :arrow_up: Replace ESLint 5 / `.eslintrc.json` with ESLint 10 flat config + `typescript-eslint`
- :arrow_up: Refresh tooling (`typedoc`, GitHub Actions) and drop legacy CI configs
- Public API, behavior, and test expectations are unchanged
