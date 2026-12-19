import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tabletreedata/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tabletreedata/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tabletreedata-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const call = (name, method, target) =>
    step(name, (p) => p.evaluate(([m, t]) => window.tree()[m](t), [method, target]));
  await step('expand', (p) => p.locator('.neu-tree-table2__expander').first().click());
  await step('choose', (p) => p.locator('tbody .neu-checkbox').last().click());
  for (const [format, scope, count] of [
    ['csv', 'visible', 4],
    ['json', 'selected', 1],
    ['xlsx', 'loaded', 4],
  ]) {
    const bytes = [];
    await step(format, async (p) => {
      const downloaded = p.waitForEvent('download');
      const result = await p.evaluate(
        async ([format, scope]) =>
          window
            .tree()
            .export({
              format,
              scope,
              filename: 'test.' + format,
              query: { page: 0, pageSize: 25, sort: [], filters: null, search: '' },
            }),
        [format, scope],
      );
      assert.equal(result.status, 'downloaded');
      assert.equal(result.rowCount, count);
      const file = await downloaded;
      assert.equal(file.suggestedFilename(), 'test.' + format);
      bytes.push(readFileSync(await file.path()));
    });
    assert.ok(bytes[0].length > 10);
    assert.deepEqual(bytes[1], bytes[0]);
  }
  await step('collapse', (p) => p.locator('.neu-tree-table2__expander').first().click());
  await state('remote');
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.at(-1).kind), 'roots'));
  await step('delegated', (p) =>
    p.evaluate(async () =>
      window.events.push(
        await window
          .tree()
          .export({
            scope: 'selected',
            format: 'csv',
            query: { page: 0, pageSize: 25, sort: [], filters: null, search: '' },
          }),
      ),
    ),
  );
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.events.at(-1).status), 'delegated'),
  );
  await state('remoteError');
  await call('retry', 'retryData', { kind: 'roots' });
  await state('lazy');
  await step('request', (p) => p.locator('.neu-tree-table2__expander').first().click());
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.at(-1).kind), 'children'));
  await call('retryChild', 'retryData', { kind: 'children', parentKey: 1 });
  await step('loadedExport', (p) =>
    p.evaluate(async () =>
      window.events.push(
        await window
          .tree()
          .export({
            scope: 'loaded',
            format: 'csv',
            query: { page: 0, pageSize: 25, sort: [], filters: null, search: '' },
          }),
      ),
    ),
  );
  await state('loaded');
  await step('order', (p) => p.locator('.neu-tree-table2__sort').first().click());
  await step('search', (p) => p.locator('[type=search]').fill('First'));
  await step('clear', (p) => p.locator('[type=search]').fill(''));
  await step('page', (p) => p.evaluate(() => window.page()));
  await both(async (p) =>
    assert.ok(
      await p.evaluate(() => window.events.some((e) => e.kind === 'roots' && e.reason === 'page')),
    ),
  );
  await state('virtual');
  await both(async (p) => assert.ok((await p.locator('tbody tr[data-node-key]').count()) <= 13));
  // Jump from the first range before any programmatic navigation has installed a spacer.
  await step('initial-jump', async (p) => {
    const viewport = p.locator('.neu-tree-table2__viewport');
    const top = await viewport.evaluate(async (el) => {
      el.scrollTop = 6000;
      for (let frame = 0; frame < 8; frame++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      return el.scrollTop;
    });
    assert.equal(top, 6000);
  });
  await call('index', 'scrollTo', { kind: 'index', index: 90 });
  await call('node', 'scrollTo', { kind: 'node', key: 400 });
  await call('offset', 'scrollTo', { kind: 'offset', offset: 600 });
  await step('scroll', (p) =>
    p.locator('.neu-tree-table2__viewport').evaluate((el) => (el.scrollTop = 1175)),
  );
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.at(-1).visible.start), 24));
  await call('focus', 'focus', { kind: 'first' });
  await call('last', 'focus', { kind: 'last' });
  await state('reversed');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tabletreedata.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
