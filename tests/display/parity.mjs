import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'display/'),
    await mount(b, 'vue', await renderToString(fixture()), 'display/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('display-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await step('space', (p) => p.locator('neu-chip').press('Space'));
  await step('enter', (p) => p.locator('neu-chip').press('Enter'));
  await step('click', (p) => p.getByText('Aceptar').click({ timeout: 2000 }));
  await state(1);
  await step('remove', (p) => p.getByLabel('Quitar').click({ timeout: 2000 }));
  await state(2);
  await step('blocked', (p) => p.locator('neu-chip').click({ force: true }));
  await state(3);
  await step('failed-image', (p) => p.locator('neu-avatar img').dispatchEvent('error'));
  await step('dark', (p) => p.evaluate(() => (document.documentElement.dataset.theme = 'dark')));
  for (const i of [4, 5, 6, 7, 8]) await state(i);
  await accessibility('indicators');
  for (const { page, errors } of sessions) {
    assert.deepEqual(errors, []);
    assert.deepEqual(await page.evaluate(() => window.events), [true, false, 'ok', 'remove']);
  }
  writeFileSync('.parity/display.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
