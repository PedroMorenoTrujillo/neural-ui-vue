import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'steps/'),
    await mount(b, 'vue', await renderToString(fixture()), 'steps/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('steps-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('compact');
  const btn = (p, i) => p.locator('.neu-stepper button').nth(i);
  await step('focus', (p) => btn(p, 0).focus());
  await both(async (p) => assert.equal(await p.locator('[role=tooltip]').innerText(), 'Uno - Inicio'));
  await step('dismiss', (p) => p.keyboard.press('Escape'));
  await step('tab', (p) => p.keyboard.press('Tab'));
  await step('next', (p) => p.keyboard.press('Enter'));
  await step('blur', async (p) => {
    await p.evaluate(() => document.activeElement.blur());
    await p.locator('[role=tooltip]').waitFor({ state: 'detached' });
  });
  await state('linear');
  await step('blocked', (p) =>
    btn(p, 3)
      .focus()
      .then(() => p.keyboard.press('Space')),
  );
  await both(async (p) => assert.deepEqual(await p.evaluate(() => window.events), [1]));
  await step('hover', async (p) => {
    await p.keyboard.press('Escape');
    await btn(p, 1).hover();
  });
  await step('leave', async (p) => {
    await p.mouse.move(0, 0);
    await p.locator('[role=tooltip]').waitFor({ state: 'detached' });
  });
  await step('desktop', (p) => p.setViewportSize({ width: 1024, height: 540 }));
  await step('english', (p) => p.evaluate(() => (document.documentElement.lang = 'en')));
  await state('free');
  await step('last', (p) => btn(p, 3).click());
  await both(async (p) => assert.deepEqual(await p.evaluate(() => window.events), [1, 3]));
  await accessibility('desktop', [
    {
      id: 'label-content-name-mismatch',
      targets: [
        ['.neu-stepper__step--completed.neu-stepper__step:nth-child(1) > button'],
        ['button[aria-label="Cuatro, step 4 of 4"]'],
      ],
    },
  ]);
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/steps.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
