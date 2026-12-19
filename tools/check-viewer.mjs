import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { browser } from '../tests/browser.mjs';

// Resolve imports in the installed consumer, including its own Vue runtime.
export async function checkViewer(cwd) {
  const bundle = await build({
    absWorkingDir: cwd,
    stdin: {
      resolveDir: cwd,
      contents: `import { createApp, h, withDirectives } from 'vue';
import { vNeuImageViewer } from '@neural-ui/vue';
const image = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>');
createApp({
  render: () => withDirectives(h('span', 'Open'), [[vNeuImageViewer, { items: [{ src: image, alt: 'Sample' }] }]])
}).mount('main');`,
    },
    define: { 'process.env.NODE_ENV': '"production"' },
    write: false,
    bundle: true,
    format: 'iife',
    target: 'es2022',
  });
  const b = await browser();
  try {
    const page = await b.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setContent('<!doctype html><main></main>');
    await page.addStyleTag({ path: join(cwd, 'node_modules/@neural-ui/vue/dist/neural.css') });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const trigger = page.locator('span.neu-iv-trigger');
    const display = () => trigger.evaluate((el) => getComputedStyle(el).display);
    const states = [await display()];
    for (const key of ['Enter', 'Space']) {
      await trigger.press(key);
      await page.waitForFunction(() => document.activeElement?.classList.contains('neu-iv__btn'));
      states.push(await display());
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => document.activeElement?.matches('span.neu-iv-trigger'));
      assert.equal(await page.locator('neu-image-viewer-overlay').count(), 0);
      states.push(await display());
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(states, ['inline', 'inline-block', 'inline', 'inline-block', 'inline']);
  } finally {
    await b.close();
  }
}
