import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'time/'),
    await mount(b, 'vue', await renderToString(fixture()), 'time/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('time-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial', [
    { id: 'label-content-name-mismatch', targets: [['.neu-timeline-grid__item']] },
  ]);
  await step('item', (p) => p.locator('[data-item-id="a"]').click());
  await step('slot', (p) => p.locator('[data-slot-key="r:a"]').press('Enter'));
  await both(async (p) => assert.equal(await p.locator('[aria-pressed=true]').count(), 2));
  for (const m of ['', 'right', 'alternate']) {
    if (m) await state(m);
    await step(m + 'threshold', (p) => p.locator('#box').evaluate((e) => (e.scrollTop = 20)));
    await step(m + 'show', (p) => p.locator('#box').evaluate((e) => (e.scrollTop = 100)));
    await step(m + 'top', (p) => p.locator('button.neu-scroll-top').press('Enter'));
    await both(async (p) => assert.equal(await p.locator('#box').evaluate((e) => e.scrollTop), 0));
  }
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/time.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
