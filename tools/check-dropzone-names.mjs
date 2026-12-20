import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { browser } from '../tests/browser.mjs';
import { createRequire } from 'node:module';

export async function checkDropzoneNames(cwd) {
  const bundle = await build({
    absWorkingDir: cwd,
    stdin: {
      resolveDir: cwd,
      contents: `import { createApp, h } from 'vue';
import { NeuUploader, NeuDataImporter, NEURAL_LOCALE } from '@neural-ui/vue';
for (const locale of ['es', 'en']) {
  const root = document.createElement('main');
  document.body.appendChild(root);
  const app = createApp({
    render: () => h('div', [
      h(NeuUploader),
      h(NeuUploader, { placeholder: 'Choose a PDF', accept: '.pdf', dropzoneLabel: 'Receipts' }),
      h(NeuDataImporter, { columns: [{ key: 'name', label: 'Name' }], label: 'Inventory' })
    ])
  });
  app.provide(NEURAL_LOCALE, locale);
  app.mount(root);
}`,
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
    await page.setContent('<!doctype html><html lang="en"><body></body></html>');
    await page.addStyleTag({ path: join(cwd, 'node_modules/@neural-ui/vue/dist/neural.css') });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.addScriptTag({
      path: createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
    });
    const zones = page.locator('.neu-uploader__dropzone');
    assert.equal(await zones.count(), 6);
    const results = [];
    for (const [i, zone] of (await zones.all()).entries()) {
      const visible = (await zone.innerText()).replace(/\s+/g, ' ').trim();
      const name = (await zone.getAttribute('aria-label'))?.replace(/\s+/g, ' ').trim();
      const context = ['', 'Receipts', 'Inventory'][i % 3];
      results.push({
        visible,
        name,
        context,
        valid: !!name && name.includes(visible) && name.includes(context),
      });
    }
    const violations = await page.evaluate(async () =>
      (
        await window.axe.run(document, { runOnly: ['label-content-name-mismatch'] })
      ).violations.flatMap((v) => v.nodes.map((n) => n.target)),
    );
    console.log('Dropzone names', results.length, 'violations', violations.length);
    assert.ok(
      results.every((r) => r.valid),
      'The name must include the visible instruction and the supplied context',
    );
    assert.deepEqual(violations, []);
    await page.bringToFront();
    for (const key of ['Enter', 'Space']) {
      const input = zones.nth(1);
      const [chooser] = await Promise.all([
        page.waitForEvent('filechooser', { timeout: 2400 }),
        input.press(key),
      ]);
      await chooser.setFiles([]);
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
