import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tableedit/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tableedit/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tableedit-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const edit = (s) =>
    step(s, async (p) => {
      await p.locator('.neu-table2__edit-actions button').first().click();
      await p.locator('.neu-table2__editor input').first().waitFor();
    });
  const btn = (s, t) =>
    step(s, (p) => p.locator('.neu-table2__edit-actions').first().getByText(t, { exact: true }).click());
  const input = '.neu-table2__editor input';
  await edit('edit');
  await step('invalid', (p) => p.locator(input).first().fill(''));
  await btn('validation', 'Save');
  await step('valid', (p) => p.locator(input).first().fill('Leon'));
  await step('second', (p) => p.locator(input).last().fill('East'));
  await btn('save', 'Save');
  await edit('reopen');
  await btn('cancel', 'Cancel');
  await state('custom');
  await edit('customEditor');
  await step('update', (p) => p.locator('.update').click());
  await step('commit', (p) => p.locator('.ok').click());
  await edit('another');
  await step('abort', (p) => p.locator('.abort').click());
  await state('empty');
  await state('loading');
  await state('error');
  await step('retry', (p) => p.getByText('Fail').click());
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tableedit.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
