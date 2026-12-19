import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tablelayout/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tablelayout/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tablelayout-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const city = 'th[data-column-id="city"]',
    buttons = city + ' .neu-table2__column-actions button';
  const click = (s, i) => step(s, (p) => p.locator(buttons).nth(i).click());
  await click('move', 1);
  await click('back', 0);
  await click('pin', 2);
  await click('end', 2);
  await click('unpin', 2);
  const handle = city + ' .neu-table2__resize-handle';
  await step('key', (p) => p.locator(handle).press('ArrowLeft'));
  await step('increase', (p) => p.locator(handle).press('ArrowRight'));
  async function resize(p) {
    const box = await p.locator(handle).boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.move(box.x - 100, box.y + box.height / 2);
  }
  await state('size');
  await step('preview', resize);
  await step('apply', (p) => p.mouse.up());
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.events.filter((e) => e.source === 'resize').length), 3),
  );
  await state('backToDrag');
  await click('hide', 3);
  await step('show', (p) => p.locator('.neu-table2__hidden-columns button').click());
  await step('drag', (p) => p.locator(city).dragTo(p.locator('th[data-column-id="zone"]')));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tablelayout.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
