import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'interactive/'),
    await mount(b, 'vue', await renderToString(fixture()), 'interactive/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('interactive-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const stroke = async (p) => {
    const r = await p.locator('svg[role=img]').boundingBox();
    await p.mouse.move(r.x + 30, r.y + 10);
    await p.mouse.down();
    await p.mouse.move(r.x + 100, r.y + 80);
  };
  await step('draft', stroke);
  await step('draw', (p) => p.mouse.up());
  const images = [];
  await both(async (p) => images.push(await p.evaluate(() => window.fixture.png())));
  assert.ok(images[0]?.startsWith('data:image/png'));
  assert.equal(images[0], images[1]);
  await step('dot', (p) => p.locator('svg[role=img]').click());
  await step('undo', (p) => p.locator('.actions button').first().click());
  await step('erase', (p) => p.locator('.actions button').last().click());
  const sep = (p) => p.locator('[role=separator]');
  await step('keyboard', (p) => sep(p).press('ArrowRight'));
  await step('drag', async (p) => {
    const r = await sep(p).boundingBox();
    await p.mouse.move(r.x + 2, r.y + 10);
    await p.mouse.down();
    await p.mouse.move(r.x + 52, r.y + 10);
  });
  await step('drop', (p) => p.mouse.up());
  await state('vertical');
  await step('down', (p) => sep(p).press('ArrowDown'));
  await step('lang', (p) =>
    p.evaluate(() => {
      document.documentElement.lang = 'de';
      document.documentElement.dir = 'rtl';
    }),
  );
  await state('horizontal');
  await step('rtl', (p) => sep(p).press('ArrowRight'));
  const input = (p) => p.locator('.neu-terminal__input');
  await step('focus', (p) => p.locator('.neu-terminal__welcome').click());
  await step('type', (p) => input(p).fill('  hello  '));
  await step('ime', async (p) => {
    await input(p).dispatchEvent('compositionstart');
    await input(p).press('Enter');
  });
  await step('submit', async (p) => {
    await input(p).dispatchEvent('compositionend');
    await input(p).press('Enter');
  });
  await state('reply');
  await step('history', (p) => input(p).press('ArrowUp'));
  await both(async (p) => assert.equal(await input(p).inputValue(), 'hello'));
  await step('next', (p) => input(p).press('ArrowDown'));
  await step('append', (p) => p.evaluate(() => window.fixture.append()));
  await state('read');
  await state('off');
  await state('clear');
  await both(async (p) => assert.equal(await p.locator('.neu-terminal__output').count(), 0));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/interactive.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
