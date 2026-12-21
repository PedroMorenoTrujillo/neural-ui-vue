import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tiering/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tiering/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tiering-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const item = (p, l) => p.getByRole('menuitem', { name: l }).first();
  const key = (k) => (p) => p.keyboard.press(k);
  await accessibility('initial');
  await step('tab', key('Tab'));
  await step('open', key('ArrowRight'));
  await step('nested', key('ArrowRight'));
  await both(async (p) => {
    assert.equal(await p.getByRole('menu').count(), 3);
    assert.equal(await p.evaluate(() => document.activeElement.innerText), 'Document');
  });
  await step('escape', key('Escape'));
  await step('close', key('ArrowLeft'));
  await step('skip', key('ArrowDown'));
  await step('home', key('Home'));
  await step('enter', key('Enter'));
  await step('last', key('End'));
  await step('activate', key('Space'));
  await step('hover', (p) => item(p, 'Files').hover());
  await step('child', (p) => item(p, 'Open').hover());
  await step('click', (p) => item(p, 'Document').click());
  await step('again', (p) => item(p, 'Files').click());
  await both(async (p) => assert.ok(await p.evaluate(() => window.events.includes('cmd:doc'))));
  await step('outside', (p) => p.mouse.click(715, 520));
  await state('locked');
  await step('reject', (p) => item(p, 'Files').click());
  await state('slot');
  await step('custom', (p) => item(p, 'Files').click());
  await step('rtl', key('ArrowLeft'));
  await step('back', key('Escape'));
  const mobile = await mount(b, 'vue', await renderToString(fixture()), 'tiering/');
  await checkTouchBranches(mobile.page);
  assert.deepEqual(mobile.errors, []);
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tiering.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}

async function checkTouchBranches(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await page.setViewportSize({ width: 360, height: 800 });
  const touch = async (label, depth) => {
    const row = page.getByRole('menuitem', { name: label }).first();
    const box = await row.boundingBox();
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await page.getByRole('menu').count(), depth, 'touchstart must not open a submenu');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    assert.equal(await page.getByRole('menu').count(), depth + 1);
  };
  await touch('Files', 1);
  await touch('Open', 2);
  assert.deepEqual(await page.evaluate(() => window.events), [['files'], ['files', 'open']]);
}
