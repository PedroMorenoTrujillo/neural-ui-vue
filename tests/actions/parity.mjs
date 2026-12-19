import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'actions/'),
    await mount(b, 'vue', await renderToString(fixture()), 'actions/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('actions-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const click = (s) => (p) => p.locator(s).click();
  const key = (k) => (p) => p.keyboard.press(k);
  const trigger = (p) => p.locator('.neu-split-button__chevron');
  const ask = click('#ask');
  await step('ask', ask);
  await accessibility('popup');
  await step('accept', click('.neu-confirm-popup__accept'));
  await step('second', ask);
  await step('reject', key('Escape'));
  await step('pending', ask);
  await step('replace', (p) =>
    p.evaluate(() => {
      window.ask();
    }),
  );
  await state('transfer');
  await state('unmount');
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events), ['ok', true, 'no', false, false, false]),
  );
  await state('controlled');
  await step('outside', (p) => p.mouse.click(685, 506));
  await state('normal');
  await step('primary', click('.neu-split-button__main'));
  await step('first', (p) => trigger(p).press('ArrowDown'));
  await accessibility('menu');
  await step('skip', key('ArrowDown'));
  await step('choose', key('Enter'));
  await step('last', (p) => trigger(p).press('ArrowUp'));
  await step('esc', key('Escape'));
  await step('toggle', (p) => trigger(p).click());
  await step('dismiss', (p) => p.mouse.click(665, 450));
  await state('disabled');
  await state('busy');
  await state('slot');
  await step('labels', (p) => trigger(p).click());
  await step('done', key('Escape'));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/actions.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
