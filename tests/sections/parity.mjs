import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'sections/'),
    await mount(b, 'vue', await renderToString(fixture()), 'sections/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('sections-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const move = (y) => async (p) => {
    await p.locator('#a').evaluate((el, n) => (el.parentElement.scrollTop = n), y);
    await p.waitForTimeout(70);
  };
  const current = (id) => both(async (p) => assert.equal(await p.locator('nav').textContent(), id));
  await current('a');
  await step('half', move(80));
  await current('a');
  await state('offset');
  await current('b');
  await step('end', move(145));
  await current('c');
  await step('hide', async (p) => {
    await p.locator('#c').evaluate((el) => (el.id = 'other'));
    await p.waitForTimeout(80);
  });
  await current('b');
  await step('first', move(0));
  await step('order', async (p) => {
    await p.locator('#b').evaluate((el) => el.parentElement.prepend(el));
    await p.waitForTimeout(80);
  });
  await current('b');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/sections.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
