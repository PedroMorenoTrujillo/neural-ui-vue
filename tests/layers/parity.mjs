import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'layers/'),
    await mount(b, 'vue', await renderToString(fixture()), 'layers/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('layers-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const key = (k) => (p) => p.keyboard.press(k);
  const click = (s) => (p) => p.locator(s).click();
  const overflow = async (expected) =>
    both(async (p) =>
      assert.deepEqual(
        await p.evaluate(() => [document.documentElement.style.overflow, document.body.style.overflow]),
        [expected, expected],
      ),
    );
  await step('side', click('#start'));
  await overflow('hidden');
  await accessibility('sidebar');
  await step('wrap', key('Shift+Tab'));
  await step('first', key('Tab'));
  await step('inside', key('Tab'));
  await step('stack', key('Enter'));
  await overflow('hidden');
  await accessibility('sheet');
  await step('draft', (p) => p.locator('section input').fill('keep'));
  await step('trap', key('Shift+Tab'));
  await step('wrap-next', key('Tab'));
  await step('escape', key('Escape'));
  await overflow('hidden');
  await both(async (p) => assert.equal(await p.evaluate(() => document.activeElement.id), 'nested'));
  await step('escape-side', key('Escape'));
  await overflow('');
  await state('locked');
  await step('locked-open', click('#sheet'));
  await both(async (p) => assert.equal(await p.locator('section input').inputValue(), 'keep'));
  await step('disabled', key('Escape'));
  await step('backdrop-locked', (p) => p.mouse.click(15, 10));
  await state('custom');
  await step('backdrop', (p) => p.mouse.click(15, 10));
  await step('custom-open', click('#sheet'));
  await step('remove', click('#special'));
  await step('recover', key('Tab'));
  await step('action', click('.neu-bottom-sheet__close'));
  await state('full');
  await step('full-open', click('#sheet'));
  await step('full-close', key('Escape'));
  await state('right');
  await step('right-open', click('#start'));
  await step('side-backdrop', (p) => p.mouse.click(10, 110));
  await state('persistent');
  await step('collapse', click('#collapse'));
  await step('expand', click('#collapse'));
  await state('hidden');
  await step('no-header', click('#start'));
  await step('finish', key('Escape'));
  await overflow('');
  const mobile = await mount(b, 'vue', await renderToString(fixture()), 'layers/');
  await checkSheetMotion(mobile.page);
  assert.deepEqual(mobile.errors, []);
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/layers.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}

async function checkSheetMotion(page) {
  await page.setViewportSize({ width: 360, height: 800 });
  const button = page.locator('#sheet');
  const panel = page.locator('.neu-bottom-sheet');
  await page.evaluate(() => {
    window.motion = [];
    document.addEventListener('transitionrun', (event) => {
      if (event.target.matches('.neu-bottom-sheet,.neu-bottom-sheet__backdrop')) {
        window.motion.push(event.propertyName);
      }
    });
  });
  const settle = () => page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));
  });
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await button.click();
    await settle();
    assert.ok(await panel.isVisible());
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'detached' });
    await settle();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'sheet');
    const transitions = await page.evaluate(() => window.motion.splice(0).sort());
    assert.deepEqual(transitions, reducedMotion === 'reduce' ? [] : ['opacity', 'opacity', 'transform', 'transform']);
  }
}
