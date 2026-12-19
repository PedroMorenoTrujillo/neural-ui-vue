import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'palette/'),
    await mount(b, 'vue', await renderToString(fixture()), 'palette/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    const id = 'palette-' + name;
    await compare(report.states.some((s) => s.step === id) ? id + '-repeat' : id);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const key = (k) => (p) => p.keyboard.press(k);
  const fill = (s) => (p) => p.locator('.neu-cmd__input').fill(s);
  await step('editable', (p) => p.locator('#editable').press('Control+k'));
  await step('open', (p) => p.locator('#open').click());
  await accessibility('visible');
  await step('accent', fill('arbol'));
  await step('keyword', fill('write'));
  await step('enter', key('Enter'));
  await both(async (p) => assert.deepEqual(await p.evaluate(() => window.events), ['save']));
  await step('shortcut', key('Control+k'));
  await step('empty', fill('foofoo'));
  await step('clear', fill(''));
  for (const [i, k] of ['ArrowDown', 'ArrowUp', 'End', 'Home', 'Escape'].entries())
    await step('nav' + i, key(k));
  await step('router', key('Control+k'));
  await step('route', (p) => p.locator('[data-command-id=home]').click());
  await both(async (p) => assert.equal(await p.evaluate(() => window.path()), '/home'));
  await state('slot');
  await step('slot-open', key('Control+k'));
  await step('backdrop', (p) => p.mouse.click(10, 10));
  await state('empty');
  await step('no-commands', key('Control+k'));
  await step('close', key('Control+k'));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/palette.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
