import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'accordion/'),
    await mount(b, 'vue', await renderToString(fixture()), 'accordion/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('accordion-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const header = (p, i) => p.locator('.neu-accordion__header').nth(i);
  await step('second', (p) => header(p, 2).click());
  await step('collapse', (p) => p.keyboard.press('Space'));
  await step('skip', (p) => p.keyboard.press('ArrowUp'));
  await both(async (p) =>
    assert.equal(await header(p, 0).evaluate((e) => e === document.activeElement), true),
  );
  await step('wrap', (p) => p.keyboard.press('ArrowUp'));
  await step('first', (p) => p.keyboard.press('ArrowDown'));
  await step('end', (p) => p.keyboard.press('End'));
  await step('home', (p) => p.keyboard.press('Home'));
  await step('open', (p) => p.keyboard.press('Enter'));
  await state('multiple');
  await step('together', (p) => header(p, 2).click());
  await both(async (p) => assert.equal(await p.locator('button[aria-expanded=true]').count(), 2));
  await both(async (p) =>
    assert.equal(await p.locator('.neu-accordion__html').nth(3).innerHTML(), '<p>Invoice</p>'),
  );
  await state('update');
  await both(async (p) =>
    assert.equal(await p.locator('.neu-accordion__html').first().innerHTML(), '<small>Changed</small>'),
  );
  await state('slots');
  await step('controlled', (p) => header(p, 4).click());
  await both(async (p) => assert.equal(await header(p, 4).getAttribute('aria-expanded'), 'false'));
  await state('accepted');
  await accessibility('accepted');
  await step('mobile', (p) => p.setViewportSize({ width: 385, height: 680 }));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/accordion.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
