import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'notifications/'),
    await mount(b, 'vue', await renderToString(fixture()), 'notifications/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('notifications-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const bell = (p) => p.locator('.neu-nc__bell').click();
  const escape = (p) => p.keyboard.press('Escape');
  await both((p) => p.clock.setFixedTime(new Date('2026-01-11T08:00:00Z')));
  await step('empty', bell);
  await accessibility('empty');
  await step('escape', escape);
  await step('push', (p) =>
    p.evaluate(() => {
      window.notices.push({ title: 'Ok', message: 'Saved', tone: 'success', duration: 0 });
      window.notices.push({ message: 'Warning', duration: 0, tone: 'warning' });
    }),
  );
  await step('read', async (p) => {
    await bell(p);
    await p.mouse.move(580, 90);
    await p.locator('.neu-nc__badge').waitFor({ state: 'detached' });
  });
  await accessibility('read');
  await step('add', (p) => p.evaluate(() => window.notices.push({ message: 'New', duration: 0 })));
  await step('all', (p) => p.locator('.neu-nc__action-btn').first().click());
  await step('remove', (p) => p.locator('.neu-nc__item-close').first().click());
  await step('outside', (p) => p.mouse.click(10, 480));
  await both((p) => p.clock.setFixedTime(new Date('2026-01-11T10:00:00Z')));
  await step('later', bell);
  await step('clear', (p) => p.locator('.neu-nc__action-btn').first().click());
  await step('back', escape);
  await step('expire', async (p) => {
    await p.evaluate(() => window.notices.push({ message: 'Temporary', duration: 100 }));
    await p.waitForTimeout(170);
  });
  await step('overflow', (p) =>
    p.evaluate(() => {
      for (let i = 0; i < 100; i++) window.notices.push({ message: String(i), duration: 0 });
    }),
  );
  await both(async (p) => assert.equal(await p.locator('.neu-nc__badge').textContent(), '99+'));
  await step('start', async (p) => {
    await p.evaluate(() => {
      window.notices.clearAll();
      document.querySelector('main > div').style.textAlign = 'left';
    });
    await bell(p);
  });
  await step('start-close', escape);
  await step('below', async (p) => {
    await p.evaluate(() => {
      const el = document.querySelector('main > div');
      el.style.textAlign = 'right';
      el.style.padding = '380px 50px 0 0';
    });
    await bell(p);
  });
  await step('below-close', escape);
  await both((p) => p.evaluate(() => (document.querySelector('main > div').style.padding = '')));
  await step('mobile', async (p) => {
    await p.evaluate(() => window.notices.clearAll());
    await p.setViewportSize({ width: 360, height: 580 });
    await bell(p);
  });
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/notifications.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
