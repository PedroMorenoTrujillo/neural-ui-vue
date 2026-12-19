import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'civil/'),
    await mount(b, 'vue', await renderToString(fixture()), 'civil/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    const id = 'civil-' + name;
    await compare(report.states.some((s) => s.step === id) ? id + '-repeat' : id);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const field = (p) => p.locator('.neu-date-input__field').first();
  const open = (p) => p.locator('.neu-date-input__open').first().click();
  const press = (k) => (p) => p.keyboard.press(k);
  const enter = (s) => (p) => field(p).fill(s);
  const day = (p, n) => p.locator('[data-civil-date="2024-02-' + n + '"]');
  await accessibility('initial');
  await step('incomplete', enter('2024-0'));
  await step('invalid', enter('2024-02-31'));
  await step('cancel', press('Escape'));
  await step('leap', enter('2024-02-29'));
  await step('commit', press('Enter'));
  await step('blur', press('Tab'));
  await step('open', open);
  await step('right', press('ArrowRight'));
  await both(async (p) => assert.equal(await p.evaluate(() => document.activeElement.tagName), 'BODY'));
  await step('home', press('Home'));
  await step('end', press('End'));
  await step('next', press('PageDown'));
  await step('prev', press('PageUp'));
  await step('escape', press('Escape'));
  await step('reopen', (p) => field(p).press('ArrowDown'));
  await step('choose', (p) => day(p, 20).click());
  await step('clear', (p) => p.locator('.neu-date-input__clear').click());
  await step('trigger', (p) => field(p).click());
  await step('backdrop', (p) => p.mouse.click(710, 530));
  await state('inline');
  await step('inline-click', (p) => day(p, 14).click());
  await state('read');
  await state('disabled');
  await state('multiple');
  await step('multi-one', (p) => day(p, 12).click());
  await step('multi-two', (p) => day(p, 19).click());
  await step('multi-remove', (p) => day(p, 12).click());
  await state('range');
  await step('range-first', (p) => day(p, 19).click());
  await step('preview', (p) => day(p, 12).hover());
  await step('range-inverse', (p) => day(p, 12).click());
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.at(-1)), {
      start: '2024-02-12',
      end: '2024-02-19',
    }),
  );
  await step('preset', (p) => p.getByText('Preset', { exact: true }).click());
  await state('month');
  const months = (p) => p.locator('[data-civil-month]'),
    years = (p) => p.locator('[data-civil-year]');
  await step('month-focus', (p) => months(p).nth(1).focus());
  await step('month-nav', press('ArrowDown'));
  await step('month-select', press('Enter'));
  await state('year');
  await step('year-focus', (p) => years(p).nth(5).focus());
  await step('year-end', press('End'));
  await step('year-select', press('Enter'));
  await step('year-page', press('PageDown'));
  await state('time');
  await step('write-time', enter('23:45'));
  await step('wrap', press('ArrowUp'));
  await both(async (p) => assert.equal(await field(p).inputValue(), '00:00'));
  await step('decrease', press('ArrowDown'));
  await step('time-open', open);
  await step('hour', (p) => p.locator('.neu-date-input__drum-arrow').nth(1).click());
  await step('minute', (p) => p.locator('.neu-date-input__drum-arrow').last().click());
  await step('time-close', press('Escape'));
  await state('datetime');
  await step('combined', enter('2024-02-13T23:15'));
  await step('date-choose', (p) => day(p, 14).click());
  await step('combined-hour', (p) => p.locator('.neu-date-input__drum-arrow').first().click());
  await state('inline');
  await step('month-choose', (p) => p.locator('select').first().selectOption('2'));
  await step('year-choose', (p) => p.locator('select').last().selectOption('2025'));
  await step('reset', (p) => p.getByText('Reset', { exact: true }).click());
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/civil.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
