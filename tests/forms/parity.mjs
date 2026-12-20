import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

function assertSameFrame(description, before, after) {
  assert.deepEqual([before.width, before.height], [after.width, after.height]);
  assert.ok(before.data.equals(after.data), description);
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
  await both(async (p) => {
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
  });
  assert.deepEqual(layouts[1], layouts[0]);

  // Flush the read-only paint at 722px before returning to the initial width.
  // A one-pixel resize alone can reuse part of the old floating label layer.
  await both(async (p) => {
    await p.bringToFront();
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await p.screenshot({ animations: 'disabled' });
  });
  await step('read-base', (p) => p.setViewportSize({ width: 720, height: 540 }));

  await both((p) => p.setViewportSize({ width: 721, height: 540 }));
  await step('read', async (p) => {
    await p.bringToFront();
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
  assert.deepEqual(readLayouts[1], readLayouts[0]);
  assertSameFrame('read before tab switch', foreground[0], foreground[1]);
  for (const [index, framework] of ['angular', 'vue'].entries()) {
    const captured = PNG.sync.read(readFileSync('.parity/forms-read-' + framework + '.png'));
    assertSameFrame(framework + ' after tab switch', foreground[index], captured);
  }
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
  const vuePage = sessions[1].page;
  const area = vuePage.locator('textarea');
  await vuePage.evaluate(() => window.state(''));
  await area.fill('');
  const ime = await vuePage.context().newCDPSession(vuePage);
  await ime.send('Input.imeSetComposition', {text:'Mañana', selectionStart:6, selectionEnd:6});
  await area.blur();
  assert.equal(await area.inputValue(), 'Mañana');
  assert.equal(await vuePage.evaluate(() => window.events.filter(e => e === 'Mañana').length), 1);
  writeFileSync('.parity/forms.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
