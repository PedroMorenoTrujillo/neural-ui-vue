import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'feedback/'),
    await mount(b, 'vue', await renderToString(fixture()), 'feedback/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('feedback-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await state(1);
  await accessibility('summary');
  await step('focus', (p) => p.getByText('Campo', { exact: true }).click());
  await step('reveal', (p) => p.getByText('Código', { exact: true }).click());
  await both(async (p) => assert.equal(await p.evaluate(() => document.activeElement.id), 'code'));
  await state(2);
  await state(3);
  for (const i of [4, 5, 6, 7]) await state(i);
  await step('action', (p) => p.getByText('Crear').click());
  await step('close', (p) => p.getByLabel('Cerrar').click());
  for (const i of [8, 9, 10, 11]) {
    await state(i);
    await step('output' + i, (p) => p.locator('button').click());
  }
  for (const { page, errors } of sessions) {
    assert.deepEqual(errors, []);
    assert.deepEqual(await page.evaluate(() => window.events.slice(0, 3)), [
      'reveal',
      'action',
      'closed',
    ]);
  }
  writeFileSync('.parity/feedback.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
