import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tabletreeslots/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tabletreeslots/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tabletreeslots-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const click = (s, sel) => step(s, (p) => p.locator(sel).first().click());
  await click('toggle', '.toggle');
  await step('edit', (p) => p.locator('tbody td[data-column-id="id"]').first().dblclick());
  await click('update', '.update');
  await click('commit', '.ok');
  await step('again', (p) => p.locator('tbody td[data-column-id="id"]').first().dblclick());
  await click('cancel', '.abort');
  await state('empty');
  await state('loading');
  await state('error');
  await click('retry', 'text=Retry');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tabletreeslots.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
