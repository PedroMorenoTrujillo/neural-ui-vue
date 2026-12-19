import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const ctx = {};
  const html = await renderToString(fixture(), ctx);
  assert.ok(Object.keys(ctx.neuInitialFormats).length >= 7);
  const sessions = [
    await mount(b, 'angular', '', 'schedule/'),
    await mount(b, 'vue', html, 'schedule/', { formats: JSON.stringify(ctx.neuInitialFormats) }),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('schedule-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const btn = (p, name) => p.getByRole('button', { name, exact: true }).first();
  const click = (name) => (p) => btn(p, name).click();
  const title = (p) => p.locator('neu-input input');
  const start = (p) => p.locator('neu-date-input input');
  const duration = (p) => p.locator('neu-number-input input');
  const save = click('Save appointment');
  const add = click('Add appointment');
  await accessibility('initial');
  await step('day', click('Day'));
  await step('next', click('Next'));
  await step('prev', click('Previous'));
  await step('new', add);
  await step('title', (p) => title(p).fill('Daily'));
  await step('gap', (p) => start(p).fill('2024-03-31T02:30'));
  await both(async (p) => assert.equal(await btn(p, 'Save appointment').isDisabled(), true));
  await step('overlap', (p) => start(p).fill('2024-10-27T02:30'));
  await step('duration', (p) => duration(p).fill('45'));
  await step('create', save);
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.at(-1).kind), 'create'));
  await step('edit', click('Edit Standup'));
  await step('rename', (p) => title(p).fill('Team'));
  await step('update', save);
  await step('cancel', (p) => p.keyboard.press('Escape'));
  await step('repeat', click('Edit Yoga'));
  await step('occurrence', save);
  await step('select-scope', async (p) => {
    await p.locator('neu-select [role=combobox]').click();
    await p.mouse.move(0, 0);
  });
  await step('series', (p) => p.getByRole('option').last().click());
  await step('time', (p) => start(p).fill('13:30'));
  await step('save-series', save);
  await step('close', click('Close editor'));
  await step('repeat-open', click('Edit Yoga'));
  await step('skip', click('Skip this appointment'));
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.filter((e) => e.kind).map((e) => e.kind)), [
      'create',
      'update',
      'update-occurrence',
      'update-series',
      'skip-occurrence',
    ]),
  );
  await step('week', click('Week'));
  await step('except', click('Next'));
  await both(async (p) => assert.equal(await p.getByText('Yoga', { exact: true }).count(), 0));
  await step('replace', click('Next'));
  await both(async (p) => assert.equal(await p.getByText('Extra', { exact: true }).count(), 1));
  await step('first-week', async (p) => {
    await click('Previous')(p);
    await click('Previous')(p);
  });
  await state('locked');
  await state('invalid');
  await state('custom');
  await step('slot', (p) => p.getByText('Standup custom').first().click());
  await step('dismiss', (p) => p.keyboard.press('Escape'));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/schedule.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
