import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tablebuilder/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tablebuilder/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tablebuilder-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const open = (s) =>
    step(s, async (p) => {
      await p.locator('.neu-table2__builder-host > button').click();
      await p.locator('.neu-table2__filter-builder').waitFor();
    });
  const list = (s, i) =>
    step(s, async (p) => {
      const el = p.locator('[role=combobox]').nth(i);
      await el.click();
      await p.locator('[role=option]').first().waitFor();
      await p.locator('.cdk-overlay-backdrop-showing').waitFor();
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const r = await el.boundingBox();
      await p.mouse.move(Math.max(0, r.x) + 3, r.y + 10);
    });
  const choose = (s, i) => step(s, (p) => p.locator('[role=option]').nth(i).click());
  await open('open');
  await both(async (p) => {
    const box = await p.locator('.neu-table2__filter-actions button').first().boundingBox();
    assert.ok(box.x + box.width < 0);
  });
  await list('fields', 0);
  await choose('field', 1);
  await step('value', (p) => p.locator('neu-input input').fill('North'));
  await list('join', 2);
  await choose('or', 1);
  await step('apply', (p) => p.locator('.neu-table2__filter-actions button').first().press('Enter'));
  await open('second');
  await list('rules', 1);
  await choose('unary', 2);
  await step('escape', (p) => p.keyboard.press('Escape'));
  await open('third');
  await step('cancel', (p) => p.locator('.neu-table2__filter-actions button').last().press('Space'));
  await state('global');
  await open('withSearch');
  await step('input', (p) => p.locator('.neu-table2__filter-builder neu-input input').fill('Mad'));
  await step('pointerApply', (p) => p.locator('.neu-table2__filter-actions button').first().click());
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tablebuilder.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
