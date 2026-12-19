import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'navigation/'),
    await mount(b, 'vue', await renderToString(fixture()), 'navigation/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('navigation-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial', [
    { id: 'label-content-name-mismatch', targets: [['.neu-dock__action--active']] },
  ]);
  const item = (p, i) => p.locator('[role=menuitem]').nth(i);
  const dismiss = async (p) => {
    await p.keyboard.press('Escape');
    await p.mouse.move(0, 0);
    await p.evaluate(() => document.activeElement?.blur());
    await p.locator('[role=tooltip]').waitFor({ state: 'detached' });
  };
  await step('crumb', (p) => p.locator('.neu-breadcrumb a').nth(1).click());
  await both(async (p) => assert.equal(await p.evaluate(() => window.path()), '/folder/Mi%20carpeta'));
  await step('first', (p) => item(p, 0).focus());
  await step('skip', (p) => p.keyboard.press('ArrowRight'));
  await step('route', (p) => p.keyboard.press('Enter'));
  await both(async (p) => assert.equal(await p.evaluate(() => window.path()), '/folder/10'));
  await step('end', (p) => p.keyboard.press('End'));
  await step('command', (p) => p.keyboard.press('Space'));
  await step('type', (p) => p.keyboard.press('a'));
  await step('home', (p) => p.keyboard.press('Home'));
  await step('blur', dismiss);
  await state('right');
  await step('vertical', (p) =>
    item(p, 0)
      .focus()
      .then(() => p.keyboard.press('ArrowDown')),
  );
  await step('close', dismiss);
  await state('rtl');
  await step('reverse', (p) =>
    item(p, 0)
      .focus()
      .then(() => p.keyboard.press('ArrowLeft')),
  );
  await step('reset', dismiss);
  await step('desktop', (p) => p.setViewportSize({ width: 1100, height: 710 }));
  await step('hover', (p) => item(p, 4).hover());
  await step('leave', dismiss);
  await state('slot');
  await state('empty');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/navigation.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
