import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tablevirtual/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tablevirtual/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tablevirtual-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const call = (name, method, target) =>
    step(name, (p) =>
      p.evaluate(
        async ([method, target]) => {
          const result = await window.table()[method](target);
          if (method === 'focusCell') window.events.push(result);
        },
        [method, target],
      ),
    );
  await accessibility('initial');
  await call('scroll-index', 'scrollTo', { index: 500 });
  await both(async (p) => {
    const rows = p.locator('tr[data-logical-index]');
    assert.equal(await rows.count(), 12);
    assert.equal(await rows.first().getAttribute('data-logical-index'), '498');
  });
  await call('scroll-key', 'scrollTo', { key: 1500 });
  await call('focus-mounted', 'focusCell', { key: 1501, columnId: 'city' });
  await call('focus-absent', 'focusCell', { key: 200, columnId: 'zone' });
  await both(async (p) =>
    assert.deepEqual(
      await p.evaluate(() => [
        document.activeElement.parentElement.dataset.logicalIndex,
        document.activeElement.dataset.columnId,
      ]),
      ['200', 'zone'],
    ),
  );
  await call('invalid', 'focusCell', { key: 2100, columnId: 'zone' });
  await call('out-of-range', 'scrollTo', { index: 2001 });
  await step('scroll', (p) =>
    p.locator('.neu-table2__viewport').evaluate((el) => (el.scrollTop = 2400)),
  );
  await state('remote');
  await call('next', 'scrollTo', { index: 1000 });
  await call('retry', 'retryData');
  const deliver = (name, kind) =>
    step(name, (p) =>
      p.evaluate((kind) => {
        const current = window.events.filter((e) => e?.requestId).at(-1);
        window.state({
          ...current,
          requestId: current.requestId - (kind === 'late' ? 1 : 0),
          range: kind === 'wrong' ? { start: 0, end: 25 } : current.range,
        });
      }, kind),
    );
  const mounted = async (n) =>
    both(async (p) => assert.equal(await p.locator('tr[data-logical-index]').count(), n));
  await deliver('stale', 'late');
  await mounted(0);
  await deliver('wrong', 'wrong');
  await mounted(0);
  await deliver('accepted', 'current');
  await mounted(0);
  await deliver('origin', 'current');
  await mounted(10);
  await call('remote-key', 'scrollTo', { key: 3 });
  await call('remote-cell', 'focusCell', { key: 4, columnId: 'city' });
  await call('not-loaded', 'focusCell', { key: 1004, columnId: 'city' });
  await call('last', 'scrollTo', { index: 1999 });
  await deliver('end', 'current');
  await state('client');
  await call('first', 'scrollTo', { index: 0 });

  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tablevirtual.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
