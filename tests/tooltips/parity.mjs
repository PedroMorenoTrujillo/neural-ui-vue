import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tooltips/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tooltips/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tooltips-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  for (const side of ['top', 'right', 'bottom', 'left', 'disabled', 'empty']) {
    await state(side);
    await step(side + '-tip', (p) => p.locator('main span').first().hover());
    await both(async (p) =>
      assert.equal(
        await p.locator('[role=tooltip]').count(),
        ['disabled', 'empty'].includes(side) ? 0 : 1,
      ),
    );
    if (side === 'right') await accessibility('visible');
    await step(side + '-out', async (p) => {
      await p.mouse.move(0, 0);
      await p.locator('[role=tooltip]').waitFor({ state: 'detached' });
    });
  }
  await both(async (page) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('main span').first().evaluate((el) => {
      el.style.cssText = 'position:fixed;left:293px;top:417.09375px;width:62px;height:44px';
    });
    await page.evaluate(() => window.state('edge'));
  });
  await step('edge-focus', (page) => page.locator('main span').first().focus());
  await step('edge-dismiss', (page) => page.keyboard.press('Escape'));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tooltips.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
