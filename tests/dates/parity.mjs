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
  await step('narrow', (p) => p.setViewportSize({ width: 400, height: 810 }));
  await both(async (p) => assert.equal(await day(p).count(), 42));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/dates.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
