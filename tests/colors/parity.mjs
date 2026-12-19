import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'colors/'),
    await mount(b, 'vue', await renderToString(fixture()), 'colors/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    const id = 'colors-' + name;
    await compare(report.states.some((s) => s.step === id) ? id + '-repeat' : id);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const open = (p) => p.locator('.neu-cp__trigger').click();
  const press = (key) => (p) => p.keyboard.press(key);
  const click = (name) => (p) => p.getByRole('button', { name, exact: true }).click();
  const field = (value) => (p) => p.locator('.neu-cp__text-input').fill(value);
  await accessibility('trigger');
  await step('open', open);
  await accessibility('panel');
  for (const key of ['Home', 'End', 'Shift+ArrowLeft', 'ArrowUp', 'PageDown', 'PageUp'])
    await step(key, press(key));
  await step('swatch', click('Color #ef4444'));
  await step('invalid', field('nonsense'));
  await step('revert', press('Escape'));
  await step('input', field('#123456'));
  await step('enter', press('Enter'));
  await step('rgb', click('RGB'));
  await step('hsl', click('HSL'));
  await step('oklch', click('OKLCH'));
  await step('area', async (p) => {
    const box = await p.locator('.neu-cp__canvas-wrap').boundingBox();
    await p.mouse.move(box.x + 14, box.y + 22);
    await p.mouse.down();
    await p.mouse.move(box.x + 111, box.y + 12);
  });
  await step('up', (p) => p.mouse.up());
  await step('hue', (p) => p.locator('.neu-cp__hue-slider').press('ArrowRight'));
  await step('close', press('Escape'));
  await state('channels');
  await step('advanced', open);
  await step('mode', click('RGB'));
  await step('channel', (p) => p.getByRole('spinbutton', { name: 'Red' }).fill('100'));
  await step('commit', press('Tab'));
  await step('alpha', (p) => p.locator('.neu-cp__alpha-slider').press('ArrowLeft'));
  await step('sample', click('Sample screen color'));
  await step('failure', async (p) => {
    await p.evaluate(() => (window.fail = true));
    await click('Sample screen color')(p);
  });
  await step('outside', (p) => p.mouse.click(1, 1));
  await state('read');
  await step('locked', open);
  await step('noChange', press('PageDown'));
  await step('dismiss', press('Escape'));
  await state('disabled');
  await state('invalid');
  await state('reset');
  await step('clear', click('Reset'));
  await both(async (p) =>
    assert.ok(await p.evaluate(() => window.events.filter((e) => e[0] === 'commit').length > 4)),
  );
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/colors.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
