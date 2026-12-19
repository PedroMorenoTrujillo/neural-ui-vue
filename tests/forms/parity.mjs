import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'forms/'),
    await mount(b, 'vue', await renderToString(fixture()), 'forms/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('forms-' + name);
  };
  const state = (s) => step(s, (p) => p.evaluate((n) => window.state(n), s));
  await step('initial');
  await accessibility('initial');
  await step('check', (p) => p.locator('neu-checkbox input').press('Space'));
  await step('switch', (p) => p.locator('neu-switch input').press('Space'));
  await step('radio', (p) => p.locator('neu-radio input').first().press('ArrowDown'));
  for (const key of ['Home', 'End', 'ArrowRight', 'ArrowLeft'])
    await step(key, (p) => p.keyboard.press(key));
  await step('text', (p) => p.locator('textarea').fill('Hola'));
  await state('mix');
  await step('resize', (p) => p.evaluate(() => window.write('Uno\nDos\nTres\nCuatro')));
  await step('mixed', (p) => p.locator('neu-checkbox input').press('Space'));
  await step('read', async (p) => {
    await p.setViewportSize({ width: 721, height: 540 });
    // Finish the resize in each browser tab before changing the control state.
    await p.bringToFront();
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await p.evaluate(() => window.state('read'));
  });
  await step('restore-width', (p) => p.setViewportSize({ width: 720, height: 540 }));
  await step('blocked', async (p) => {
    await p.locator('neu-checkbox input').press('Space');
    await p.locator('neu-switch input').press('Space');
    await p.locator('neu-radio input').last().press('Home');
  });
  await state('err');
  await state('off');
  await state('hidden');
  for (const { page, errors } of sessions) {
    assert.deepEqual(errors, []);
    assert.deepEqual(await page.evaluate(() => window.events.filter((e) => e !== 'touch')), [
      true,
      true,
      'three',
      'one',
      'three',
      'one',
      'three',
      'Hola',
      false,
    ]);
  }
  writeFileSync('.parity/forms.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
