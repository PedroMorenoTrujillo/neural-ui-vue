import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'compare/'),
    await mount(b, 'vue', await renderToString(fixture()), 'compare/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('compare-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const key = (k) => (p) => p.locator('input').press(k);
  await step('right', key('ArrowRight'));
  await state('rtl');
  await step('rtl-key', key('ArrowRight'));
  await state('vertical');
  await step('up', key('ArrowUp'));
  await step('end', key('End'));
  await step('home', key('Home'));
  await step('down', async (p) => {
    await p.mouse.move(60, 40);
    await p.mouse.down();
  });
  await step('drag', (p) => p.mouse.move(180, 120));
  await step('release', (p) => p.mouse.up());
  await state('hover');
  await step('move', (p) => p.mouse.move(270, 100));
  await state('disabled');
  await step('ignored', (p) => p.mouse.click(100, 50));
  const click = (name) => (p) => p.getByRole('button', { name, exact: true }).click();
  await step('filter-a', click('A'));
  await step('filter-b', click('B'));
  await step('clear', click('Borrar'));
  await state('single');
  await step('select', click('Elegir'));
  await step('replace', click('A'));
  await both(async (p) => assert.equal(await p.locator('[aria-pressed=true]').innerText(), 'A'));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/compare.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
