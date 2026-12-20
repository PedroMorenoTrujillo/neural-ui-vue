import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { browser } from '../tests/browser.mjs';

// Exercise the published entry point and stylesheet in the npm pack consumer.
// A fixed-size list must not move again when the next window of rows mounts.
export async function checkVirtualScroll(cwd) {
  const bundle = await build({
    absWorkingDir: cwd,
    stdin: {
      resolveDir: cwd,
      contents: `import { createApp, h } from 'vue';
import { NeuVirtualList } from '@neural-ui/vue';
const items = Array.from({ length: 200 }, (_, id) => ({ id }));
window.ranges = [];
createApp({
  render: () => h(NeuVirtualList, {
    items, itemKey: row => row.id, visibleRows: 6, itemSize: 48,
    onRangeChange: range => window.ranges.push(range)
  }, { item: ({ $implicit }) => h('span', String($implicit.id)) })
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
    for (const reducedMotion of ['reduce', 'no-preference']) {
      const page = await b.newPage({ reducedMotion });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.setContent('<!doctype html><main></main>');
      await page.addStyleTag({ path: join(cwd, 'node_modules/@neural-ui/vue/dist/neural.css') });
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
      const list = page.getByRole('list');
      await list.focus();
      for (const offset of [840, 5500, 0]) {
        const actual = await list.evaluate(async (el, y) => {
          const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
          for (let i = 0; i < 4; i++) await frame();
          const before = window.ranges.length;
          el.scrollTo({ top: y, behavior: 'instant' });
          for (let i = 0; i < 18; i++) await frame();
          const top = el.getBoundingClientRect().top;
          const row = [...el.querySelectorAll('[role=listitem]')].find(item => {
            const rect = item.getBoundingClientRect();
            return rect.top <= top && rect.bottom > top;
          });
          return { offset: el.scrollTop, first: row?.textContent, events: window.ranges.length - before };
        }, offset);
        assert.deepEqual(actual, { offset, first: String(Math.floor(offset / 48)), events: 1 }, reducedMotion);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await b.close();
  }
}
