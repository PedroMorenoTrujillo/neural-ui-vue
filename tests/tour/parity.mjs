import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tour/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tour/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tour-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const button = (name) => (p) => p.getByRole('button', { name, exact: true }).click();
  await step('start', button('Start'));
  await accessibility('dialog');
  await step('moved', (p) =>
    p.evaluate(() => (document.getElementById('first').style.marginLeft = '100px')),
  );
  await step('tab', (p) => p.keyboard.press('Tab'));
  await step('reverse', (p) => p.keyboard.press('Shift+Tab'));
  await step('next', button('Next'));
  await step('back', button('Previous'));
  await step('skip', button('Skip'));
  await step('again', button('Start'));
  await step('escape', (p) => p.keyboard.press('Escape'));
  await step('reopen', button('Start'));
  await step('next2', button('Next'));
  await step('done', button('Done'));
  await state('absent');
  await state('late');
  await state('hidden');
  await step('restored', (p) => p.evaluate(() => window.state('late')));
  await state('closed');
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events), [
      1,
      0,
      'skip',
      'skip',
      1,
      'done',
      'third',
      'third',
    ]),
  );
  const mobile = await mount(b, 'vue', await renderToString(fixture()), 'tour/');
  await checkMobileTour(mobile.page);
  assert.deepEqual(mobile.errors, []);
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tour.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}

async function checkMobileTour(page) {
  await page.setViewportSize({ width: 360, height: 800 });
  const start = page.locator('#first');
  await start.evaluate((el) => { el.style.marginLeft = '44px'; });
  await start.click();
  const panel = page.getByRole('dialog');
  for (const action of ['Next', 'Done']) {
    await panel.getByRole('button', { name: action }).waitFor();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const box = await panel.boundingBox();
    const marker = await page.locator('.neu-tour__marker').boundingBox();
    assert.equal(box.x, 12);
    assert.equal(360 - box.x - box.width, 12);
    assert.ok(box.y + box.height <= marker.y || box.y >= marker.y + marker.height);
    await panel.getByRole('button', { name: action }).click();
  }
  assert.equal(await page.evaluate(() => document.activeElement.id), 'first');
}
