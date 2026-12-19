import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'interval/'),
    await mount(b, 'vue', await renderToString(fixture()), 'interval/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('interval-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const field = (p, i) => p.locator('input').nth(i);
  const fill = (i, s) => (p) => field(p, i).fill(s);
  const press = (k) => (p) => p.keyboard.press(k);
  await accessibility('initial');
  await step('focus', (p) => p.getByText('Focus').click());
  await step('late', fill(0, '2024-02-20T13:00'));
  await step('reversed', press('Tab'));
  await step('fix', fill(1, '2024-02-20T14:00'));
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.at(-1)), {
      start: '2024-02-20T13:00',
      end: '2024-02-20T14:00',
    }),
  );
  await step('below', fill(0, '2024-01-30T14:00'));
  await step('reset', (p) => p.getByText('Reset').click());
  await both(async (p) => assert.equal(await field(p, 0).inputValue(), '02/20/2024, 13:00'));
  await step('above', fill(1, '2024-03-10T09:00'));
  await state('spanish');
  await step('recover', fill(1, '2024-02-24T10:00'));
  await step('commit', press('Enter'));
  await step('panel', (p) => p.locator('.neu-date-input__open').last().click());
  await step('pick', (p) => p.locator('[data-civil-date="2024-02-25"]').click());
  await both(async (p) => {
    const r = await p.locator('.neu-date-input__drum-arrow').nth(1).boundingBox();
    assert.ok(r.y > p.viewportSize().height);
  });
  await step('tall', (p) => p.setViewportSize({ width: 720, height: 920 }));
  await step('hour', (p) => p.locator('.neu-date-input__drum-arrow').nth(1).click());
  await step('escape', press('Escape'));
  await state('error');
  await state('disabled');
  await state('readonly');
  await state('small');
  await step('narrow', (p) => p.setViewportSize({ width: 356, height: 670 }));
  await step('empty', fill(0, ''));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/interval.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
