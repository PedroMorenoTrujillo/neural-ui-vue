import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'media/'),
    await mount(b, 'vue', await renderToString(fixture()), 'media/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('media-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('media');
  const click = (s, sel) => step(s, (p) => p.locator(sel).click()),
    key = (s, k) => step(s, (p) => p.keyboard.press(k));
  await click('next', '.neu-gallery__nav--next');
  await key('end', 'End');
  await step('home', async (p) => {
    await p.locator('.neu-gallery__preview').focus();
    await p.keyboard.press('Home');
  });
  await click('show', '.neu-gallery__preview');
  await accessibility('viewer');
  await key('zoom', '+');
  await click('rotate', '[title="Rotate right"]');
  await click('flip', '[title="Flip horizontally"]');
  await click('vertical', '[title="Flip vertically"]');
  await key('zoomMore', '+');
  await key('zoomLimit', '+');
  const swipe = async (p) => {
    await p.mouse.move(400, 295);
    await p.mouse.down();
    await p.mouse.move(325, 300);
    await p.mouse.up();
  };
  await step('pan', swipe);
  await both(async (p) =>
    assert.match(
      await p.locator('.neu-iv__img').getAttribute('style'),
      /translate\(-75px, 5px\) scale\(1.5\)/,
    ),
  );
  await key('change', 'ArrowRight');
  await both(async (p) =>
    assert.match(await p.locator('.neu-iv__img').getAttribute('style'), /scale\(1\) rotate\(0deg\)/),
  );
  await step('slide', swipe);
  await click('previous', '.neu-iv__arrow--prev');
  await step('wheel', (p) => p.locator('.neu-iv__stage').dispatchEvent('wheel', { deltaY: -1 }));
  await click('reset', '[title="Reset image"]');
  await key('trap', 'Tab');
  await key('close', 'Escape');
  await click('alone', 'span.neu-iv-trigger');
  await key('zoomOut', '-');
  await key('left', 'ArrowLeft');
  await key('limit', 'ArrowLeft');
  await step('exit', async (p) => {
    await p.bringToFront();
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => document.activeElement?.matches('span.neu-iv-trigger'));
    assert.equal(await p.locator('.neu-iv__stage:visible').count(), 0);
  });
  await key('keyboard', 'Space');
  await click('dismiss', '.neu-iv__btn--close');
  await state('controlled');
  await click('propose', '.neu-gallery__nav--next');
  await state('wrap');
  await key('first', 'Home');
  await key('round', 'ArrowLeft');
  await click('thumbnail', '.neu-gallery__thumbnail:first-child');
  await state('static');
  await step('broken', (p) => p.locator('.neu-gallery__image').dispatchEvent('error'));
  await state('single');
  await state('slots');
  await click('slotted', '.neu-gallery__preview');
  await key('captionChange', 'ArrowRight');
  await key('finish', 'Escape');
  await state('empty');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/media.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
