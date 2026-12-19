import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'mega/'),
    await mount(b, 'vue', await renderToString(fixture()), 'mega/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('mega-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const btn = (p, name) => p.getByRole('button', { name }).first();
  const click = (name) => (p) => btn(p, name).click();
  const press = (k) => (p) => p.keyboard.press(k);
  await accessibility('initial');
  await step('open', click('Files'));
  await step('tab', press('Tab'));
  await step('escape', press('Escape'));
  await step('reopen', click('Files'));
  await step('hover', (p) => btn(p, 'Tools').hover());
  await step('outside', (p) => p.mouse.click(710, 520));
  await step('command', click('Edit'));
  await step('files', click('Files'));
  await step('leaf', click('Save'));
  await step('again', click('Files'));
  await step('link', (p) => p.getByText('Local', { exact: true }).click());
  await both(async (p) => assert.equal(await p.evaluate(() => window.path()), '/page/12'));
  await state('vertical');
  await step('side', click('Files'));
  await state('disabled');
  await state('rtl');
  await step('right', click('Files'));
  await step('dismiss', press('Escape'));
  await state('custom');
  await step('custom-open', click('Files'));
  await step('resize', async (p) => {
    await p.setViewportSize({ width: 460, height: 600 });
    await p.waitForTimeout(100);
  });
  await step('toggle', click('Toggle navigation'));
  await step('inline', click('Files'));
  await step('inline-reopen', click('Files'));
  await step('panel-back', async (p) => {
    await btn(p, 'Save').focus();
    await p.keyboard.press('Escape');
  });
  await both(async (p) => assert.equal(await p.getByRole('region').count(), 0));
  await step('mobile-back', async (p) => {
    await btn(p, 'Toggle navigation').focus();
    await p.keyboard.press('Escape');
  });
  await step('wide', async (p) => {
    await p.setViewportSize({ width: 720, height: 540 });
    await p.waitForTimeout(100);
  });
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/mega.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
