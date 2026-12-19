import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'view/'),
    await mount(b, 'vue', await renderToString(fixture()), 'view/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('view-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const next = (p) => p.locator('nav button').last().click();
  await step('next', next);
  await step('grid', (p) => p.locator('.neu-data-view__mode').nth(1).click());
  await step('table', (p) => p.locator('.neu-data-view__mode').nth(2).press('Space'));
  await step('open', async (p) => {
    await p.mouse.move(0, 0);
    await p.locator('[role=combobox]').press('Enter');
  });
  await step('sort', (p) => p.locator('[role=option]').first().click());
  await step('search', (p) => p.locator('input').fill('Ne'));
  await step('empty', (p) => p.locator('input').fill('zzz'));
  await state('loading');
  await state('remote');
  await step('proposal', next);
  await state('ready');
  await step('stack', (p) => p.locator('#show').click());
  await step('action', (p) => p.locator('.neu-toast__action').press('Enter'));
  await step('close', (p) => p.locator('.neu-toast__close').first().click());
  await step('clear', (p) => p.evaluate(() => window.notify('clear')));
  await step('timer', (p) => p.evaluate(() => window.notify('timer')));
  await step('resume', async (p) => {
    await p.evaluate(() => window.notify('resume'));
    await p.locator('.neu-toast').waitFor({ state: 'detached' });
  });
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/view.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
