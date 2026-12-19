import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'pagination/'),
    await mount(b, 'vue', await renderToString(fixture()), 'pagination/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('pagination-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const nav = (p) => p.locator('.neu-pagination__btn--nav');
  const open = (label) =>
    step(label, async (p) => {
      await p.mouse.move(0, 0);
      await p.locator('[role=combobox]').press('Enter');
    });
  await step('next', (p) => nav(p).last().click());
  await step('last', (p) => p.locator('[aria-label="Página 37"]').click());
  await step('back', (p) => nav(p).first().press('Enter'));
  await open('sizes');
  await step('choose', (p) => p.locator('[role=option]').nth(1).click());
  await state('reject');
  await open('again');
  await step('decline', (p) => p.locator('[role=option]').first().click());
  await both(async (p) =>
    assert.equal((await p.locator('.neu-select__value').innerText()).trim(), '25'),
  );
  await state('above');
  await open('flip');
  await step('escape', (p) => p.keyboard.press('Escape'));
  await step('lang', (p) => p.evaluate(() => (document.documentElement.lang = 'en')));
  await state('none');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/pagination.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
