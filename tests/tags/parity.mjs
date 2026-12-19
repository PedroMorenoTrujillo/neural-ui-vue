import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tags/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tags/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tags-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const input = (p) => p.locator('input').first();
  const key = (k) => (p) => p.keyboard.press(k);
  const fill = (s) => async (p) => {
    await input(p).fill(s);
    await p.waitForTimeout(45);
  };
  const click = (t) => (p) => p.getByText(t, { exact: true }).first().click();
  const paste = (s) => (p) =>
    input(p).evaluate((el, txt) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', txt);
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    }, s);
  await accessibility('initial');
  await step('focus', (p) => input(p).focus());
  await step('type', fill('al'));
  await step('next', key('ArrowDown'));
  await step('prev', key('ArrowUp'));
  await step('activate', key('Enter'));
  await step('paste', paste('Beta, Beta, X, Y'));
  await step('sort', click('Reorder'));
  await step('reset', click('Reset'));
  await both(async (p) => assert.equal(await p.locator('.neu-input-tags__item').count(), 3));
  await step('chip', (p) => p.locator('.neu-input-tags__remove').first().focus());
  await step('right', key('ArrowRight'));
  await step('delete', key('Delete'));
  await step('clear', click('Clear'));
  await step('retry', click('Retry'));
  await step('hover', (p) => p.locator('[role=option]').last().hover());
  await step('select', (p) => p.locator('[role=option]').last().click());
  await step('back', async (p) => {
    await input(p).focus();
    await p.keyboard.press('Backspace');
  });
  await step('free', fill('new'));
  await step('separator', key(','));
  await step('ime', async (p) => {
    await input(p).dispatchEvent('compositionstart');
    await input(p).fill('漢字,');
    await input(p).dispatchEvent('compositionend');
  });
  await step('blur-draft', fill('next'));
  await step('blur', key('Tab'));
  await state('disabled');
  await state('read');
  await state('error');
  await state('auto');
  await step('empty', click('Clear'));
  await step('auto-query', fill('Al'));
  await state('load');
  await step('escape', key('Escape'));
  await state('group');
  await step('group-focus', (p) => input(p).focus());
  await both(async (p) => assert.equal(await p.getByRole('option').count(), 2));
  await accessibility('suggestions');
  await step('slot-select', (p) => p.getByRole('option').last().click());
  await step('slot-remove', (p) => p.locator('.remove').click());
  await step('search', fill('ma'));
  await step('none', fill('ox'));
  await step('return', key('Escape'));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tags.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
