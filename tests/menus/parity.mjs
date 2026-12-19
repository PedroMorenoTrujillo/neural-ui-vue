import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'menus/'),
    await mount(b, 'vue', await renderToString(fixture()), 'menus/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('menus-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  // Angular Core 2.5.4 checks disabled, even for calls with items outside the visible menu.
  await both(async (page) => {
    const emitted = await page.evaluate(() => {
      const start = window.events.length;
      for (const index of [1, 2, 3]) window.activateAt(index);
      return window.events.slice(start);
    });
    assert.deepEqual(emitted, ['hidden', 'sep']);
  });
  await step('programmatic-visibility');
  const key = (k) => (p) => p.keyboard.press(k);
  const button = (p) => p.locator('main button').first();
  await accessibility('tree');
  await step('start', (p) => button(p).focus());
  for (const [i, k] of [
    'ArrowDown',
    'ArrowRight',
    'ArrowDown',
    'Enter',
    'Escape',
    'ArrowRight',
    'ArrowLeft',
    'Home',
    'Space',
    'End',
    'ArrowRight',
    'ArrowLeft',
  ].entries())
    await step('nav' + i, key(k));
  await state('owned');
  await step('reject', (p) => p.locator('[data-neu-menu-index="4"]').click());
  await state('slot');
  await state('popup');
  await step('last', (p) => button(p).press('ArrowUp'));
  await step('close-child', key('Escape'));
  await step('dismiss', key('Escape'));
  await step('again', (p) => button(p).press('ArrowDown'));
  await step('activate', key('Enter'));
  await step('mouse', (p) => button(p).click());
  await step('outside', (p) => p.mouse.click(680, 510));
  await state('bar');
  await accessibility('bar');
  await step('bar-start', (p) => button(p).focus());
  await step('bar-next', key('ArrowRight'));
  await step('bar-open', key('ArrowDown'));
  await step('bar-select', key('Enter'));
  await step('bar-end', key('End'));
  await step('bar-last', key('ArrowUp'));
  await step('bar-close', key('Escape'));
  await state('barSlot');
  await step('slot-open', (p) => p.locator('.neu-menu-button__trigger').first().click());
  await step('slot-dismiss', key('Escape'));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/menus.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
