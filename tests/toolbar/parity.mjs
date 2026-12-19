import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'toolbar/'),
    await mount(b, 'vue', await renderToString(fixture()), 'toolbar/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('toolbar-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const width = (w) => (p) => p.setViewportSize({ width: w, height: 590 });
  const more = (p) => p.locator('.neu-menu-button__trigger');
  await step('large', width(1200));
  await accessibility('large');
  await step('inline', (p) => p.locator('[data-neu-toolbar-action=save]').click());
  await step('focused', (p) => p.locator('[data-neu-toolbar-action=export]').focus());
  await step('narrow', width(440));
  await both(async (p) =>
    assert.equal(await more(p).evaluate((e) => e === document.activeElement), true),
  );
  await step('open', (p) => more(p).press('ArrowDown'));
  await step('choose', (p) => p.keyboard.press('Enter'));
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.length), 2));
  await step('again', (p) => more(p).press('ArrowDown'));
  await step('grow', width(1150));
  await step('phone', width(360));
  for (const mode of ['small', 'shadow', 'compact', 'wrap', 'empty', 'restore']) await state(mode);
  await accessibility('mobile');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/toolbar.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
