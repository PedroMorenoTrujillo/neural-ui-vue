import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'fields/'),
    await mount(b, 'vue', await renderToString(fixture()), 'fields/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('fields-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const area = (p) => p.locator('textarea');
  const tel = (p) => p.locator('[type=tel]').last();
  const slider = (p) => p.locator('input[type=range]');
  for (const key of ['ArrowRight', 'PageUp', 'End', 'Home'])
    await step(key, async (p) => {
      await slider(p).press(key);
      await p.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
    });
  await step('range', (p) => p.evaluate(() => window.range()));
  await step('key', (p) => p.locator('[role=slider]').first().press('End'));
  await step('drag', async (p) => {
    const r = await p.locator('.neu-slider__track-wrap').boundingBox();
    await p.mouse.move(r.x + 15, r.y + r.height / 2);
    await p.mouse.down();
    await p.mouse.move(r.x + 100, r.y + r.height / 2);
    await p.mouse.up();
  });
  await state('vertical');
  await step('min', (p) => p.locator('[role=slider]').last().press('Home'));
  await state('normal');
  await step('open', (p) => area(p).fill('Hola @al'));
  await step('next', (p) => area(p).press('ArrowDown'));
  await step('choose', (p) => area(p).press('Enter'));
  await step('query', (p) => area(p).fill('@'));
  await step('escape', (p) => area(p).press('Escape'));
  await step('ime', async (p) => {
    await area(p).dispatchEvent('compositionstart');
    await area(p).fill('Hola @a');
  });
  await step('endIme', (p) => area(p).dispatchEvent('compositionend'));
  await step('pointer', (p) => p.locator('.neu-mention__option').first().click());
  await step('partial', (p) => tel(p).fill('61'));
  await step('valid', (p) => tel(p).fill('612345678'));
  await step('international', (p) => tel(p).fill('+1 202 555 0142'));
  await step('country', (p) => p.locator('[role=combobox]').press('Enter'));
  await step('filter', (p) => p.locator('input[type=search]').fill('Spain'));
  await step('region', (p) => p.locator('[role=option]').first().click());
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.filter((e) => e?.region).map((e) => e.e164)), [
      null,
      '+34612345678',
      '+12025550142',
      '+12025550142',
    ]),
  );
  await state('read');
  await state('err');
  await state('off');
  await state('hidden');
  const touchPage = sessions[1].page;
  const device = await touchPage.context().newCDPSession(touchPage);
  await device.send('Emulation.setTouchEmulationEnabled', {enabled:true, maxTouchPoints:1});
  await touchPage.setViewportSize({width:360, height:838});
  assert.equal(await touchPage.evaluate(() => matchMedia('(pointer:coarse)').matches), true);
  for (const orientation of ['normal', 'vertical']) {
    await touchPage.evaluate(state => { window.range(); window.state(state); }, orientation);
    const thumbs = touchPage.locator('.neu-slider__range-thumb');
    assert.equal(await thumbs.count(),2);
    for(const thumb of await thumbs.all()) {
      const geometry = await thumb.evaluate(n => {
        const rect = n.getBoundingClientRect();
        const track = n.parentElement.getBoundingClientRect();
        const paint = getComputedStyle(n, '::before');
        return [rect.width,rect.height,rect.width-parseFloat(paint.left)-parseFloat(paint.right),
          rect.height-parseFloat(paint.top)-parseFloat(paint.bottom),
          n.getAttribute('aria-orientation')==='vertical'?track.width:track.height];
      });
      assert.deepEqual(geometry,[44,44,18,18,44]);
    }
  }
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/fields.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
