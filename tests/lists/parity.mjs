import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'lists/'),
    await mount(b, 'vue', await renderToString(fixture()), 'lists/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('lists-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const btn = (p, i) => p.locator('.neu-toggle-group__btn').nth(i);
  await step('multi', (p) => btn(p, 0).click());
  await step('move', (p) => btn(p, 0).press('ArrowRight'));
  await step('space', (p) => p.keyboard.press('Space'));
  await step('single', (p) => btn(p, 3).click());
  await step('deselect', (p) => btn(p, 3).click());
  await state('lock');
  await step('ignore', (p) => btn(p, 0).click());
  await state('off');
  const nav = (p) => p.locator('.neu-carousel__nav').last();
  await step('next', (p) => nav(p).click());
  await step('end', (p) => nav(p).press('End'));
  await state('loop');
  await step('wrap', (p) => nav(p).click());
  await step('swipe', async (p) => {
    const box = await p.locator('.neu-carousel__track').boundingBox();
    await p.mouse.move(box.x + 120, box.y + 6);
    await p.mouse.down();
    await p.mouse.move(box.x + 30, box.y + 6);
    await p.mouse.up();
  });
  await state('vertical');
  await step('down', (p) => nav(p).press('ArrowDown'));
  await state('auto');
  await step('pause', (p) => p.locator('.neu-carousel__autoplay').click());
  await state('fixed');
  await step('proposal', (p) => nav(p).click());
  await step('medium', (p) => p.setViewportSize({ width: 640, height: 600 }));
  await step('small', (p) => p.setViewportSize({ width: 410, height: 650 }));
  await state('rows');
  for (const [label, target] of Object.entries({
    byKey: { key: 'Row 650', align: 'center' },
    byIndex: { index: 999, align: 'end' },
    top: { index: 0 },
  }))
    await step(label, async (p) => assert.equal(await p.evaluate((t) => window.jump(t), target), true));
  await state('variable');
  await step('scroll', (p) => p.locator('[role=list]').evaluate((e) => (e.scrollTop = 245)));
  await both(async (p) => assert.ok((await p.locator('[role=listitem]').count()) < 12));
  await state('empty');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/lists.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
