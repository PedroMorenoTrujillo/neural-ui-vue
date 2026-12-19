import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tablefilters/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tablefilters/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tablefilters-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const row = (p, id) => p.locator('.neu-table2__filter-row [data-column-id="' + id + '"]');
  const field = (p, id) => row(p, id).locator('neu-input input');
  const apply = (p, id) => row(p, id).getByText('Apply', { exact: true }).click();
  const clear = (p, id) => row(p, id).getByText('Clear', { exact: true }).click();
  await accessibility('initial', [
    {
      id: 'color-contrast',
      targets: ['name', 'amount'].map((id) => [
        'td[data-column-id="' +
          id +
          '"] > .neu-table2__row-filter > neu-table-query-host > neu-table-query-controls > button',
      ]),
    },
  ]);
  await step('draft', (p) => field(p, 'name').fill('Al'));
  await step('apply', (p) => apply(p, 'name'));
  await both(async (p) => assert.equal(await p.locator('tbody tr[data-row-key]').count(), 2));
  await step('clear', (p) => clear(p, 'name'));
  await step('number', (p) => field(p, 'amount').fill('45'));
  await step('zero', (p) => field(p, 'amount').press('Enter'));
  await step('recover', async (p) => {
    await field(p, 'amount').fill('8');
    await field(p, 'amount').press('Enter');
  });
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.at(-1).filters.value), 8));
  await step('amount-clear', (p) => clear(p, 'amount'));
  await step('open', async (p) => {
    await row(p, 'name').locator('[role=combobox]').click();
    await p.mouse.move(0, 0);
  });
  await step('unary', (p) => p.locator('[role=option]').last().click());
  await step('empty', (p) => apply(p, 'name'));
  await step('reset', (p) => clear(p, 'name'));
  await state('immediate');
  await step('debounce', async (p) => {
    await field(p, 'amount').fill('2');
    await p.waitForTimeout(100);
  });
  await step('remove', (p) => clear(p, 'amount'));
  await state('custom');
  await step('slot-apply', (p) => p.locator('#custom').click());
  await step('slot-clear', (p) => p.locator('#reset').click());
  await state('menu');
  const trigger = (p) => p.locator('.neu-table2__filter-trigger').first();
  const dialog = (p) => p.getByRole('dialog');
  const openMenu = async (p) => {
    await trigger(p).click();
    await p.mouse.move(0, 0);
  };
  await step('menu-open', openMenu);
  await step('menu-draft', (p) => dialog(p).locator('input').last().fill('Al'));
  await step('menu-submit', (p) => dialog(p).locator('input').last().press('Enter'));
  await both(async (p) => assert.equal(await trigger(p).getAttribute('aria-pressed'), 'true'));
  await step('reopen', openMenu);
  await step('tab', (p) => p.keyboard.press('Tab'));
  await step('wrap', (p) => p.keyboard.press('Shift+Tab'));
  await step('escape', (p) => p.keyboard.press('Escape'));
  await step('open-clear', openMenu);
  await step('clear-filter', (p) => dialog(p).getByText('Clear', { exact: true }).click());
  await step('open-rules', openMenu);
  await step('rules', async (p) => {
    await dialog(p).locator('[role=combobox]').click();
    await p.mouse.move(0, 0);
  });
  await step('choose-rule', (p) => p.locator('[role=option]').last().click());
  await step('cancel', (p) => dialog(p).getByText('Cancel', { exact: true }).click());
  await step('open-wheel', openMenu);
  await step('wheel', async (p) => {
    await p.mouse.wheel(0, 30);
    await dialog(p).waitFor({ state: 'detached' });
    await p.mouse.move(1, 1);
  });
  await step('open-amount', (p) => p.locator('.neu-table2__filter-trigger').last().click());
  await step('dismiss', (p) => p.mouse.click(15, 15));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tablefilters.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
