import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'grid/'),
    await mount(b, 'vue', await renderToString(fixture()), 'grid/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('grid-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const handle = (p) => p.locator('.neu-dg__tile-handle').first();
  const press = (key) => (p) => handle(p).press(key);
  await accessibility('grid');
  await step('start', press('ArrowUp'));
  await step('right', press('ArrowRight'));
  await step('down', press('ArrowDown'));
  await state('rtl');
  await step('rtlRight', press('ArrowRight'));
  await step('rtlLeft', press('ArrowLeft'));
  await state('wide');
  await state('plain');
  const drag = async (p) => {
    const a = await handle(p).boundingBox(),
      b = await p.locator('.neu-dg__tile-handle').nth(1).boundingBox();
    await p.mouse.move(a.x + 20, a.y + 16);
    await p.mouse.down();
    await p.mouse.move(a.x + 32, a.y + 16);
    await p.mouse.move(b.x + 24, b.y + 16, { steps: 10 });
  };
  await step('drag', drag);
  await step('escape', (p) => p.keyboard.press('Escape'));
  await step('cancel', (p) => p.mouse.up());
  await step('again', drag);
  await step('drop', (p) => p.mouse.up());
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.map((e) => e.map((t) => t.id).join(''))), [
      'bac',
      'bac',
      'bac',
      'bac',
    ]),
  );
  await step('narrow', (p) => p.setViewportSize({ width: 540, height: 540 }));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/grid.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
