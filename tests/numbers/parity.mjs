import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'numbers/'),
    await mount(b, 'vue', await renderToString(fixture()), 'numbers/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('numbers-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const field = (p) => p.locator('[role=spinbutton]');
  for (const [k, s] of ['-', '1,2', '1.25', '1,234.50', '5001', 'abc', ''].entries())
    await step('input' + k, (p) => field(p).fill(s));
  for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End', 'Enter'])
    await step(key, (p) => field(p).press(key));
  await state('lines');
  await step('currency', (p) => field(p).fill('12,50'));
  await step('blur', (p) => field(p).press('Tab'));
  await step('add', (p) => p.locator('.neu-number-input__btn--inc').click());
  await state('tall');
  await step('dec', (p) => p.locator('.neu-number-input__btn--dec').click());
  await state('read');
  await step('locked', (p) => field(p).press('ArrowUp'));
  await state('error');
  await state('off');
  await step('reset', (p) => p.getByText('Reset').click());
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/numbers.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
