import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'crop/'),
    await mount(b, 'vue', await renderToString(fixture()), 'crop/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    // Chromium does not enumerate the 150 ms input thumb shadow in document.getAnimations().
    if (['zoom', 'horizontal', 'vertical', 'drag'].includes(name))
      await both((p) => p.waitForTimeout(170));
    await compare('crop-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('empty');
  await step('invalid', (p) =>
    p.evaluate(() => window.setFile(new File(['x'], 'bad.svg', { type: 'image/svg+xml' }))),
  );
  await state('es');
  await step('broken', (p) =>
    p.evaluate(() => window.setFile(new File(['x'], 'bad.png', { type: 'image/png' }))),
  );
  await both((p) => p.locator('[role="alert"]').waitFor());
  await step('ready', async (p) => {
    await p.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      for (let x = 0; x < 128; x++) {
        ctx.fillStyle = 'rgb(' + x + ',20,70)';
        ctx.fillRect(x, 0, 1, 96);
      }
      const blob = await new Promise((r) => canvas.toBlob(r));
      // Give both documents the same URL for strict src comparison.
      const create = URL.createObjectURL;
      URL.createObjectURL = () => canvas.toDataURL();
      window.setFile(new File([blob], 'test.png', { type: 'image/png' }));
      requestAnimationFrame(() => (URL.createObjectURL = create));
    });
    await p.locator('[role=img]').waitFor();
  });
  await accessibility('ready');
  await step('zoom', (p) => p.locator('input').first().press('End'));
  await step('horizontal', (p) => p.locator('input').nth(1).press('Home'));
  await step('vertical', (p) => p.locator('input').nth(2).press('ArrowRight'));
  await step('drag', async (p) => {
    const r = await p.locator('[role=img]').boundingBox();
    await p.mouse.move(r.x + 150, r.y + 80);
    await p.mouse.down();
    await p.mouse.move(r.x + 120, r.y + 74);
    await p.mouse.up();
  });
  await state('wide');
  await step('png', async (p) => {
    await p.locator('button').last().click();
    await p.waitForFunction(() => window.events.length === 1);
    const info = await p.evaluate(async () => {
      const blob = window.events[0];
      const b = await createImageBitmap(blob);
      return [blob.type, b.width, b.height, Array.from(new Uint8Array(await blob.arrayBuffer()))];
    });
    assert.equal(info[0], 'image/png');
    assert.deepEqual(info.slice(1, 3), [43, 21]);
    await p.evaluate((info) => (window.events[0] = info), info);
  });
  await step('cancel', (p) => p.locator('button').first().click());
  await both(async (p) => assert.equal(await p.evaluate(() => window.events[1]), 'cancel'));
  await step('clear', (p) => p.evaluate(() => window.setFile(null)));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/crop.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
