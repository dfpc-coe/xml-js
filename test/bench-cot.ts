import { performance } from 'node:perf_hooks';
import fs from 'node:fs';
import * as baseline from 'xml-js-baseline';
import * as convert from '../index.js';

// npm run bench: this build against the last sax 1 release, on CoT events

const events = JSON.parse(fs.readFileSync(new URL('./fixtures/cot-events.json', import.meta.url), 'utf8')) as Array<string>;
const valid = events.filter((xml) => {
    try {
        baseline.xml2js(xml, { compact: true });
        return true;
    } catch {
        return false;
    }
});

const single = valid.filter((xml) => !/[\t\n\r]/.test(xml));
const multi = valid.filter((xml) => /[\t\n\r]/.test(xml));

function time(run: () => void): number {
    for (let i = 0; i < 200; i++) run();

    let best = Infinity;
    for (let round = 0; round < 7; round++) {
        const start = performance.now();
        for (let i = 0; i < 300; i++) run();
        best = Math.min(best, performance.now() - start);
    }

    return best / 300;
}

function row(name: string, docs: Array<string>, before: () => void, after: () => void): void {
    const a = time(before) / docs.length * 1000;
    const b = time(after) / docs.length * 1000;
    console.log(`${name.padEnd(34)} ${a.toFixed(2).padStart(8)} ${b.toFixed(2).padStart(8)} ${(a / b).toFixed(2).padStart(6)}x`);
}

console.log(`${''.padEnd(34)} ${'sax 1'.padStart(8)} ${'now'.padStart(8)}   (µs per event)`);

for (const [label, docs] of [['single-line', single], ['multi-line', multi]] as const) {
    if (docs.length === 0) continue;

    const trees = docs.map((xml) => baseline.xml2js(xml, { compact: true }));

    row(`xml2js compact, ${label} (${docs.length})`, docs,
        () => { for (const xml of docs) baseline.xml2js(xml, { compact: true }); },
        () => { for (const xml of docs) convert.xml2js(xml, { compact: true }); });
    row(`xml2js non-compact, ${label}`, docs,
        () => { for (const xml of docs) baseline.xml2js(xml, { compact: false }); },
        () => { for (const xml of docs) convert.xml2js(xml, { compact: false }); });
    row(`js2xml compact, ${label}`, docs,
        () => { for (const tree of trees) baseline.js2xml(tree, { compact: true }); },
        () => { for (const tree of trees) convert.js2xml(tree, { compact: true }); });
    row(`js2xml compact + spaces, ${label}`, docs,
        () => { for (const tree of trees) baseline.js2xml(tree, { compact: true, spaces: 2 }); },
        () => { for (const tree of trees) convert.js2xml(tree, { compact: true, spaces: 2 }); });
}
