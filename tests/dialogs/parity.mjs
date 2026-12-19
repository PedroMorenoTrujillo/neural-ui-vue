import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const context = {};
await renderToString(fixture(), context);
assert.ok(context.neuStyles.get('dialog').includes('.neu-dialog-panel'));
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'dialogs/'),
    await mount(b, 'vue', await renderToString(fixture()), 'dialogs/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('dialogs-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const key = (k) => (p) => p.keyboard.press(k);
  const click = (s) => (p) => p.locator(s).click();
  const open = click('#dialog-open');
  const max = click('.neu-dialog__maximize');
  const resize = (p) => p.locator('.neu-dialog__resize-handle');
  const drag = (selector, dx, dy) => async (p) => {
    const box = await p.locator(selector).boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + dx, y + dy, { steps: 4 });
    await p.mouse.up();
  };
  await step('large', (p) => p.setViewportSize({ width: 1060, height: 800 }));
  await step('open', open);
  await accessibility('visible');
  await step('backward', key('Shift+Tab'));
  await step('forward', key('Tab'));
  await step('draft', (p) => p.locator('input').fill('keep'));
  await step('nested', click('#open-nested'));
  await step('escape-top', key('Escape'));
  await both(async (p) =>
    assert.equal(await p.evaluate(() => document.activeElement.id), 'open-nested'),
  );
  await step('drag', drag('.neu-dialog__header', 34, 40));
  await step('resize', drag('.neu-dialog__resize-handle', 42, 27));
  await step('resize-keys', (p) => resize(p).press('Shift+ArrowLeft'));
  await step('maximize', max);
  await step('restore', max);
  await state('owned');
  await step('proposal', max);
  await state('locked');
  await step('deny', key('Escape'));
  await state('small');
  await step('close', click('.neu-dialog__close'));
  await step('reopen', open);
  await both(async (p) => assert.equal(await p.locator('input').inputValue(), 'keep'));
  await both(async (p) => {
    const target = await p.locator('#apply').boundingBox(),
      handle = await resize(p).boundingBox();
    assert.ok(target.x + target.width > handle.x && target.y + target.height > handle.y);
  });
  await step('programmatic', (p) => p.locator('#apply').press('Enter'));
  await state('viewport');
  await step('phone', (p) => p.setViewportSize({ width: 390, height: 720 }));
  await step('narrow', open);
  await step('close-mobile', key('Escape'));
  await step('desktop', (p) => p.setViewportSize({ width: 1000, height: 770 }));
  await step('again', open);
  await step('outside', (p) => p.mouse.click(10, 10));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/dialogs.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
