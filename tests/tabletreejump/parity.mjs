import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { renderToString } from 'vue/server-renderer';
import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { fixture } from './vue.ts';

const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tabletreejump/'),
    await mount(b, 'vue', process.env.TREE_HYDRATE === '1' ? await renderToString(fixture()) : '', 'tabletreejump/'),
  ];
  const { both, compare, report, failures } = await comparator(sessions);
  const externalTransitions = process.env.TREE_GLOBAL_TRANSITIONS === '1';
  const results = [];
  await both(async (page) => {
    await page.setViewportSize({ width: 1440, height: 940 });
    await page.addStyleTag({ content:
      'main { font: 15px/1.62 system-ui; max-width: 808px; margin: 1600px auto } * {box-sizing:border-box}' +
      (externalTransitions ? '* { transition-duration: 0.01ms !important }' : '')
    });
    const viewport = page.locator('.neu-tree-table2__viewport');
    await viewport.locator('[data-virtual-spacer="after"]').waitFor({ state: 'attached' });
    await viewport.scrollIntoViewIfNeeded();
  });
  await compare('tree-jump-initial');
  for (const offset of [5500, 7000, 1250]) {
    await both(async (page) => {
      const actual = await page.locator('.neu-tree-table2__viewport').evaluate(async (el, y) => {
        el.scrollTop = y;
        for (let frame = 0; frame < 10; frame++) {
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        return { offset: el.scrollTop, first: el.querySelector('tbody tr[data-node-key]')?.getAttribute('data-node-key') };
      }, offset);
      results.push({ requested: offset, ...actual });
    });
    await compare('tree-jump-' + offset);
  }
  for (const s of sessions) assert.deepEqual(s.errors, []);
  console.log(results, failures);
  assert.deepEqual(failures, []);
  for (const row of results) {
    assert.equal(row.offset, row.requested);
    assert.equal(row.first, 'string:' + (Math.floor(row.requested / 44) - 5));
  }
  if (!externalTransitions) writeFileSync('.parity/tabletreejump.json', JSON.stringify(report, null, 2));
} finally {
  await b.close();
}
