import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { compile } from '@vue/compiler-ssr';
import { createSSRApp, h, withDirectives } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { vNeuImageViewer } from '../dist/neural.js';

test('a compiled template preserves the native button label and following siblings during SSR', async () => {
  const { code } = compile(
    '<div><button v-neu-image-viewer="images" class="photo" :aria-label="label">View</button><output>Ready</output></div>',
    { mode: 'function' },
  );
  const app = createSSRApp({
    ssrRender: new Function('require', code)(createRequire(import.meta.url)),
    setup: () => ({ images: ['photo.svg'], label: 'View coast' }),
  });
  app.directive('neu-image-viewer', vNeuImageViewer);
  const errors = [];
  app.config.errorHandler = (error) => errors.push(error);
  const html = await renderToString(app);
  assert.deepEqual(errors, []);
  assert.match(html, /class="photo neu-iv-trigger"/);
  assert.match(html, /aria-label="View coast"/);
  assert.match(html, /tabindex="0"/);
  assert.match(html, /role="button"/);
  assert.match(html, /View<\/button><output>Ready<\/output>/);
});

test('render functions retain label precedence and fallback text on the server', async () => {
  for (const [attrs, label] of [
    [{ 'aria-label': 'View coast', alt: 'Coast' }, 'View coast'],
    [{ alt: 'Coast' }, 'Coast'],
    [{}, 'Open image viewer'],
  ]) {
    const app = createSSRApp({
      render: () => withDirectives(h('img', attrs), [[vNeuImageViewer, 'photo.svg']]),
    });
    assert.ok((await renderToString(app)).includes('aria-label="' + label + '"'));
  }
});
