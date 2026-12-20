import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

function comparePaint(description, before, after) {
  assert.deepEqual([before.width, before.height], [after.width, after.height]);
  let changed = 0;
  let first;
  for (let i = 0; i < before.data.length; i += 4) {
    if (before.data.readUInt32LE(i) === after.data.readUInt32LE(i)) continue;
    first ??= {
      x: (i / 4) % before.width,
      y: Math.floor(i / 4 / before.width),
      before: before.data.toString('hex', i, i + 4),
      after: after.data.toString('hex', i, i + 4),
    };
    changed++;
  }
  if (changed) console.log(description, { changed, first });
  return changed;
}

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
  const layouts = [];
  const foreground = [];
  const readLayouts = [];
  // Compare the resized fields separately, before switching to read-only.
  await step('resize-width', async (p) => {
    await p.bringToFront();
    await p.setViewportSize({ width: 722, height: 540 });
    await p.waitForFunction(() => innerWidth === 722);
  });
  await step('read', async (p) => {
    await p.bringToFront();
    await p.evaluate(() => window.state('read'));
    // Keep this tab active until the renderer has applied the new control
    // state and finished painting the floating label at the new width.
    await p.waitForFunction(() => {
      const field = document.querySelector('textarea');
      return field.readOnly && !field.classList.contains('neu-textarea__field--auto-resize');
    });
    layouts.push(await p.evaluate(async () => {
      const label = document.querySelector('.neu-textarea__label');
      const field = document.querySelector('textarea');
      await document.fonts.ready;
      await Promise.all(label.getAnimations().map((animation) => animation.finished));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return [field.getBoundingClientRect().toJSON(), label.getBoundingClientRect().toJSON(),
        getComputedStyle(label).transform, getComputedStyle(label).backgroundColor];
    }));
    // Refresh the native control at the comparison width after the state
    // change. The following step checks it again at the original 720px.
    await p.setViewportSize({ width: 721, height: 540 });
    // Finish the resize in the foreground before another page takes focus.
    await p.waitForFunction(() => innerWidth === 721 && document.hasFocus());
    readLayouts.push(await p.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return ['textarea', '.neu-textarea__label'].map(selector => {
        const node = document.querySelector(selector);
        const style = getComputedStyle(node);
        return [node.getBoundingClientRect().toJSON(), style.transform, style.backgroundColor];
      });
    }));
    foreground.push(PNG.sync.read(await p.screenshot({ animations: 'disabled' })));
  });
  assert.deepEqual(layouts[1], layouts[0]);
  assert.deepEqual(readLayouts[1], readLayouts[0]);
  const changes = [comparePaint('read before tab switch', foreground[0], foreground[1])];
  for (const [index, framework] of ['angular', 'vue'].entries()) {
    const captured = PNG.sync.read(readFileSync('.parity/forms-read-' + framework + '.png'));
    changes.push(comparePaint(framework + ' after tab switch', foreground[index], captured));
  }
  if (changes.some(Boolean)) console.log('read geometry', JSON.stringify(readLayouts));
  assert.deepEqual(changes, [0, 0, 0]);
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
