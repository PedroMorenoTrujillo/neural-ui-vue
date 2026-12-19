import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tablequery/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tablequery/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tablequery-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await both((p) => p.locator('.neu-table2__page-size').waitFor());
  await step('initial');
  const search = (p) => p.locator('.neu-table2__search input');
  const wait = (p) => search(p).waitFor();
  await both(wait);
  await accessibility('initial', [{ id: 'color-contrast', targets: [['.neu-button--solid']] }]);
  await step('next', (p) => p.locator('.neu-table2__page-control').nth(2).click());
  await step('jump', async (p) => {
    const el = p.locator('[role=spinbutton]');
    await el.fill('4');
    await el.press('Tab');
  });
  await step('size', async (p) => {
    await p.mouse.move(0, 0);
    await p.locator('[role=combobox]').press('Enter');
  });
  await step('choose', (p) => p.locator('[role=option]').last().click());
  await step('search', (p) => search(p).fill('Madrid'));
  await step('cancel', (p) => search(p).press('Escape'));
  await step('draft', (p) => search(p).fill('Sevilla'));
  await step('apply', (p) => search(p).press('Enter'));
  await step('clear', (p) => p.locator('.neu-table2__search button').last().click());
  await state('both');
  await state('remote');
  await state('answer');
  await step('request', (p) => p.locator('.neu-table2__page-control').nth(2).click());
  await state('stale');
  await state('respond');
  await step('sort', (p) => p.locator('th button').click());
  await state('sorted');
  await state('loading');
  await state('error');
  await step('retry', (p) => p.locator('td button').click());
  await both(async (p) => {
    const requests = await p.evaluate(() =>
      window.events
        .filter((e) => e.requestId)
        .map((e) => [e.requestId, e.queryRevision, e.reason, e.query.page]),
    );
    assert.deepEqual(requests, [
      [1, 5, 'initial', 0],
      [2, 6, 'query', 1],
      [3, 7, 'query', 0],
      [4, 7, 'retry', 0],
    ]);
  });
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tablequery.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
