import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'speed/'),
    await mount(b, 'vue', await renderToString(fixture()), 'speed/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('speed-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const trigger = (p) => p.locator('.neu-speed-dial__trigger');
  const key = (k) => (p) => p.keyboard.press(k);
  const click = (p) => trigger(p).click();
  const outside = (p) => p.mouse.click(30, 40);
  await accessibility('closed');
  await both(p => trigger(p).press('ArrowDown'));
  const [reference, consumer] = sessions.map(s => s.page);
  async function offsets(page) {
    await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))));
    return page.locator('.neu-speed-dial__root').evaluate(root => {
      const center = el => { const r = el.getBoundingClientRect(); return r.x + r.width / 2 };
      return [...root.querySelectorAll('.neu-speed-dial__action')].map(a => center(a)-center(root));
    });
  }
  assert.deepEqual(await offsets(reference), [-2,-2,-2,-2]);
  assert.deepEqual(await offsets(consumer), [0,0,0,0]);
  await reference.screenshot({path: '.parity/speed-down-2.5.4.png'});
  // Only the 52px item's origin differs within the 56px trigger box.
  await reference.addStyleTag({content: '.neu-speed-dial__item { margin: auto; }'});
  report.expectedDifferences = { itemOffset: { angular: -2, vue: 0 } };
  await step('down');
  await both(async (p) =>
    assert.equal(await p.evaluate(() => document.activeElement.dataset.neuSpeedIndex), '0'),
  );
  await step('skip', key('ArrowDown'));
  await step('last', key('End'));
  await step('activate', key('Enter'));
  await both(async (p) =>
    assert.equal(await trigger(p).evaluate((e) => e === document.activeElement), true),
  );
  await step('up', key('ArrowUp'));
  await step('escape', key('Escape'));
  await step('click', click);
  await step('outside', outside);
  await state('mask');
  await step('masked', click);
  await step('backdrop', outside);
  await state('circle');
  await step('radial', click);
  await accessibility('open');
  await state('semi');
  await state('quarter');
  await state('disabled');
  await state('templates');
  await step('custom', click);
  await step('custom-close', click);
  await state('reject');
  await step('reject-open', click);
  await both(async (p) => assert.equal(await trigger(p).getAttribute('aria-expanded'), 'false'));
  await state('controlled');
  await step('accept-open', click);
  await step('accept-close', key('Escape'));
  await state('empty');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/speed.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
