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
  assert.equal(ctx.neuInitialTime.localDate, '2024-02-29');
  assert.equal(ctx.neuInitialTime.timeZone, 'Europe/Madrid');
  const sessions = [
    await mount(b, 'angular', '', 'dates/'),
    await mount(b, 'vue', html, 'dates/', { clock: JSON.stringify(ctx.neuInitialTime) }),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('dates-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const day = (p) => p.locator('.neu-calendar__day-select');
  const nav = (i) => (p) => p.locator('.neu-calendar__nav-btn').nth(i).click();
  await both(async (p) => assert.equal(await day(p).count(), 42));
  await accessibility('initial', [
    {
      id: 'label-content-name-mismatch',
      targets: [
        ['button[aria-current="date"]'],
        ['.neu-calendar__day-select[aria-label="Friday, March 1, 2024, 1 event"]'],
        ['.neu-calendar__agenda-event[title="Day · All day"][aria-label="Day · All day"]'],
        ['.neu-calendar__event--success'],
        ['.neu-calendar__event--info'],
      ],
    },
  ]);
  await step('next', nav(1));
  await step('previous', nav(0));
  await step('today', (p) => p.locator('.neu-calendar__today').click());
  await step('wide', (p) => p.setViewportSize({ width: 1280, height: 940 }));
  await step('more', (p) => p.locator('.neu-calendar__more').first().click());
  await step('agenda', (p) => p.locator('.neu-calendar__agenda-event').last().click());
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.at(-1).title), 'Review'));
  await step('enter', async (p) => {
    await day(p).nth(10).focus();
    await p.keyboard.press('Enter');
  });
  await both(async (p) =>
    assert.ok(await p.evaluate(() => document.activeElement.matches('.neu-calendar__agenda'))),
  );
  await step('space', async (p) => {
    await day(p).nth(12).focus();
    await p.keyboard.press('Space');
  });
  await step('event', (p) => p.locator('.neu-calendar__event--compact').first().click());
  await state('week');
  await step('week-next', nav(1));
  await step('week-back', nav(0));
  await step('week-event', (p) => p.locator('.neu-calendar__week-events button').first().click());
  await state('sun');
  await state('hidden');
  await state('blocked');
  await step('proposal', nav(1));
  await state('slot');
  await step('custom', (p) => p.locator('.neu-calendar__event--compact').first().click());
  await state('custom-week');
  await state('invalid');
  await both((p) => p.setViewportSize({ width: 400, height: 810 }));
  // 2.5.4 has the old 48px grid. Retain the raw reference, then compare every
  // pixel against the same Angular DOM with only the approved compact metrics.
  const [reference, consumer] = sessions.map(s => s.page);
  const height = p => p.locator('.neu-calendar__day').first().evaluate(n => n.offsetHeight);
  assert.equal(await height(reference), 48);
  assert.equal(await height(consumer), 52);
  await reference.screenshot({path: '.parity/dates-narrow-2.5.4.png'});
  await reference.addStyleTag({content: `
    .neu-calendar--month .neu-calendar__weekdays,
    .neu-calendar--month .neu-calendar__month-grid { gap:4px; }
    .neu-calendar--month .neu-calendar__month-grid { grid-auto-rows:52px; }
    .neu-calendar--month .neu-calendar__weekday { font-size:10px; }
    .neu-calendar--month .neu-calendar__day { padding:0; border-radius:7px; grid-template-rows:1fr; }
    .neu-calendar--month .neu-calendar__day-select { min-inline-size:0; border-radius:6px; }
    .neu-calendar--month .neu-calendar__day-number { inline-size:min(26px, calc(100% - 4px)); height:auto; aspect-ratio:1; font-size:12px; }
    .neu-calendar--month .neu-calendar__day-count { bottom:4px; }
  `});
  report.expectedDifferences = { narrow: 'Compact month, 52px rows and centered dates instead of the 2.5.4 grid' };
  await step('narrow');
  for (const width of [320, 360, 540, 600]) {
    await consumer.setViewportSize({ width, height: 810 });
    const dimensions = await consumer.locator('.neu-calendar__day').evaluateAll(days => days.map(cell => {
      const box = cell.getBoundingClientRect();
      const btn = cell.querySelector('button').getBoundingClientRect();
      const num = cell.querySelector('.neu-calendar__day-number').getBoundingClientRect();
      return { inside: btn.left >= box.left && btn.right <= box.right,
        offset: Math.abs(num.x + num.width / 2 - box.x - box.width / 2), height: box.height };
    }));
    assert.equal(dimensions.length, 42);
    for (const d of dimensions) assert.ok(d.inside && d.offset < 0.1 && d.height === 52, JSON.stringify(d));
  }
  await both(async (p) => assert.equal(await day(p).count(), 42));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/dates.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
