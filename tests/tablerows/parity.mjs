import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tablerows/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tablerows/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tablerows-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await both((p) => p.locator('thead input').waitFor());
  await step('initial');
  const row = (p, id) => p.locator('[data-row-key="' + id + '"]');
  const field = (p, id) => row(p, id).locator('input');
  await accessibility('initial');
  await step('check', (p) => row(p, 1).locator('.neu-checkbox__box').click());
  await step('enter', (p) => field(p, 3).press('Enter'));
  await step('all', (p) => p.locator('thead input').press('Enter'));
  await step('toggle', (p) => p.locator('thead .neu-checkbox__box').click());
  await step('expand', (p) => row(p, 1).locator('button').click());
  await step('close', (p) => row(p, 1).locator('button').click());
  await step('row', (p) => row(p, 1).locator('[data-column-id]').click());
  await step('range', (p) =>
    row(p, 4)
      .locator('[data-column-id]')
      .click({ modifiers: ['Shift'] }),
  );
  await step('disabled', (p) => row(p, 2).locator('[data-column-id]').click());
  await step('menu', (p) => row(p, 1).locator('[data-column-id]').click({ button: 'right' }));
  await step('move', (p) => row(p, 1).dragTo(row(p, 3)));
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.at(-1)), {
      key: 1,
      beforeKey: 3,
      fromIndex: 0,
      toIndex: 2,
    }),
  );
  await state('reject');
  await step('denied', (p) => row(p, 1).locator('.neu-checkbox__box').click());
  await state('single');
  await step('radio', (p) => field(p, 1).click());
  await step('switch', (p) => field(p, 3).press('Enter'));
  await step('deselect', (p) => field(p, 3).click());
  await both(async (p) => assert.equal(await p.locator('input:checked').count(), 0));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tablerows.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
