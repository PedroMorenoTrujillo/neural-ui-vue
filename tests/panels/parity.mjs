import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'panels/'),
    await mount(b, 'vue', await renderToString(fixture()), 'panels/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('panels-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  await step('open', (p) => p.locator('neu-panel button').click());
  await step('fill', (p) => p.locator('fieldset input').fill('Mantener'));
  await step('fieldset', (p) => p.locator('legend button').press('Enter'));
  await step('restore', (p) => p.locator('legend button').press('Space'));
  await both(async (p) => assert.equal(await p.locator('fieldset input').inputValue(), 'Mantener'));
  await step('next', (p) => p.locator('[role=tab]').first().press('ArrowRight'));
  await step('activate', (p) => p.keyboard.press('Enter'));
  await state('rtl');
  await step('back', (p) => p.keyboard.press('ArrowRight'));
  await step('label', (p) => p.locator('[role=tab]').nth(3).click());
  await step('y', (p) => p.locator('[role=scrollbar]').first().press('ArrowDown'));
  await step('x', (p) => p.locator('[role=scrollbar]').last().press('End'));
  await state('off');
  await step('close', (p) => p.locator('neu-panel button').click());
  await both(async (p) => {
    assert.equal(await p.locator('.neu-panel__body').count(), 0);
    assert.equal(await p.locator('.neu-scroll-area__viewport').evaluate((el) => el.scrollTop), 20);
  });
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/panels.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
