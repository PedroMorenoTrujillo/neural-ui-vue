import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tablegroups/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tablegroups/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tablegroups-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const toggle = (s, i) => step(s, (p) => p.locator('.neu-table2__disclosure').nth(i).click());
  await toggle('north', 0);
  await toggle('south', 1);
  const key = (s, k) => step(s, (p) => p.keyboard.press(k));
  await step('focus', (p) => p.locator('tbody td[data-column-id]').first().focus());
  await key('right', 'ArrowRight');
  await key('down', 'ArrowDown');
  await key('home', 'Home');
  await key('last', 'Control+End');
  await key('wrap', 'ArrowDown');
  await key('first', 'Control+Home');
  await state('rows');
  await step('row', (p) => p.locator('tbody tr[data-row-key]').first().focus());
  await key('prev', 'ArrowUp');
  await key('next', 'ArrowDown');
  await key('end', 'End');
  await state('merged');
  await both(async (p) => assert.equal(await p.locator('td[rowspan="2"]').count(), 1));
  await step('order', (p) => p.locator('.neu-table2__sort-button').first().click());
  await state('failed');
  await state('custom');
  await toggle('collapse', 0);
  await toggle('restore', 0);
  await accessibility('groups');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tablegroups.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
