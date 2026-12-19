import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'nav/'),
    await mount(b, 'vue', await renderToString(fixture()), 'nav/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('nav-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const group = (p) => p.locator('.neu-nav__item--parent').first();
  const toggle = (p) => p.locator('.neu-nav__toggle-tab');
  const flyout = (p) => p.locator('.neu-nav__flyout');
  await accessibility('initial');
  await step('group', (p) => group(p).click());
  await step('subgroup', (p) => p.getByText('Stats', { exact: true }).click());
  await step('route', (p) => p.getByText('Charts', { exact: true }).click());
  await both(async (p) => assert.equal(await p.evaluate(() => window.path()), '/stats/graph'));
  await step('collapse', (p) => toggle(p).click());
  await step('hover', (p) => group(p).hover());
  await step('fly', (p) => flyout(p).getByText('Charts').hover());
  await step('focus', (p) => flyout(p).getByText('Charts').focus());
  await step('escape', (p) => p.keyboard.press('Escape'));
  await step('outside', async (p) => {
    await p.mouse.move(700, 500);
    await p.keyboard.press('Tab');
    await p.waitForTimeout(270);
  });
  await step('keyboard', (p) => group(p).focus());
  await step('fly-link', async (p) => {
    await flyout(p).getByText('Members').click();
    await p.waitForTimeout(240);
  });
  await step('expand', (p) => toggle(p).click());
  await state('locked');
  await step('reject', (p) => toggle(p).click());
  await step('away', async (p) => {
    await p.mouse.move(709, 510);
    await p.waitForTimeout(240);
  });
  await state('rtl');
  await step('right', (p) => group(p).focus());
  await step('leave', async (p) => {
    await p.mouse.move(700, 500);
    await p.keyboard.press('Tab');
    await p.waitForTimeout(270);
  });
  await state('fixed');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/nav.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
