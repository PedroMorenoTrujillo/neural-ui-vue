import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as vue from '../dist/neural.js';

const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const { catalog, directives, sha } = read('reference/catalog.json');
const suites = read('tests/coverage.json');
const names = readdirSync('tests', { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);
assert.deepEqual(names.sort(), Object.keys(suites).sort());
const verified = new Set(),
  slots = new Set(),
  results = [];
// Exercise native focus and file-picker behavior early on hosted runners.
const first = ['behaviors', 'forms', 'media', 'uploads'];
const ordered = [...first, 'report', ...Object.keys(suites).filter((suite) => !first.includes(suite))];
for (const suite of ordered) {
  const path = suite === 'report' ? 'tests/parity.mjs' : 'tests/' + suite + '/parity.mjs';
  console.log(path);
  execFileSync(process.execPath, ['--experimental-strip-types', path], { stdio: 'inherit' });
  const { states, accessibility, timing } = read('.parity/' + suite + '.json');
  assert.ok(states.length && states.every((s) => !s.diff.length && s.pixels === 0));
  const { components = [], templates = [] } = suites[suite] ?? {};
  for (const name of components) {
    assert.ok(
      catalog.some(
        (c) =>
          c.name ===
          'Neu' + name + (['DateInput', 'InlineEditor'].includes(name) ? 'Control' : 'Component'),
      ) && vue['Neu' + name],
      name,
    );
    assert.ok(!verified.has(name));
    verified.add(name);
  }
  for (const name of templates) {
    assert.ok(directives.some((d) => d.name === name));
    slots.add(name);
  }
  results.push({ suite, components, templates, states: states.length, accessibility, timing });
}
const summary = {
  sha,
  components: verified.size,
  catalog: catalog.length,
  partial: catalog
    .filter((c) => !verified.has(c.name.replace(/^Neu|(?:Control|Component)$/g, '')))
    .map((c) => c.name),
  slots: slots.size,
  directives: directives.length,
  states: results.reduce((n, r) => n + r.states, 0),
};
assert.equal(summary.components, summary.catalog);
assert.equal(summary.slots, summary.directives);
assert.deepEqual(summary.partial, []);
writeFileSync('.parity/summary.json', JSON.stringify({ ...summary, results }, null, 2) + '\n');
console.log(summary);
