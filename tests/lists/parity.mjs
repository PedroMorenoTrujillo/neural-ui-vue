import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'lists/'),
    await mount(b, 'vue', await renderToString(fixture()), 'lists/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('lists-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const btn = (p, i) => p.locator('.neu-toggle-group__btn').nth(i);
  await step('multi', (p) => btn(p, 0).click());
  await step('move', (p) => btn(p, 0).press('ArrowRight'));
  await step('space', (p) => p.keyboard.press('Space'));
  await step('single', (p) => btn(p, 3).click());
  await step('deselect', (p) => btn(p, 3).click());
  await state('lock');
  await step('ignore', (p) => btn(p, 0).click());
  await state('off');
  const nav = (p) => p.locator('.neu-carousel__nav').last();
  await step('next', (p) => nav(p).click());
  await step('end', (p) => nav(p).press('End'));
  await state('loop');
  await step('wrap', (p) => nav(p).click());
  await step('swipe', async (p) => {
    const box = await p.locator('.neu-carousel__track').boundingBox();
    await p.mouse.move(box.x + 120, box.y + 6);
    await p.mouse.down();
    await p.mouse.move(box.x + 30, box.y + 6);
    await p.mouse.up();
  });
  await state('vertical');
  await step('down', (p) => nav(p).press('ArrowDown'));
  await state('auto');
  await step('pause', (p) => p.locator('.neu-carousel__autoplay').click());
  await state('fixed');
  await step('proposal', (p) => nav(p).click());
  await step('medium', (p) => p.setViewportSize({ width: 640, height: 600 }));
  await both(p => p.setViewportSize({ width: 410, height: 650 }));
  const [reference, consumer] = sessions.map(s => s.page);
  const wrap = p => btn(p, 0).evaluate(n => getComputedStyle(n).whiteSpace);
  assert.equal(await wrap(reference), 'nowrap');
  assert.equal(await wrap(consumer), 'normal');
  await reference.screenshot({path: '.parity/lists-small-2.5.4.png'});
  // Mobile labels have intrinsic minimum widths, including custom slot text.
  await reference.addStyleTag({content: `
    .neu-toggle-group {flex-wrap:wrap}
    .neu-toggle-group > .neu-toggle-group__btn {
      white-space: normal; overflow-wrap: break-word; flex-wrap: wrap;
      max-inline-size: 100%; min-inline-size: min-content; padding-inline: var(--neu-space-2);
    }
  `});
  report.expectedDifferences = { mobile: 'Reserve intrinsic widths for multiword labels' };
  await step('small');
  await state('rows');
  for (const [label, target] of Object.entries({
    byKey: { key: 'Row 650', align: 'center' },
    byIndex: { index: 999, align: 'end' },
    top: { index: 0 },
  }))
    await step(label, async (p) => assert.equal(await p.evaluate((t) => window.jump(t), target), true));
  await state('variable');
  await step('scroll', (p) => p.locator('[role=list]').evaluate((e) => (e.scrollTop = 245)));
  await both(async (p) => assert.ok((await p.locator('[role=listitem]').count()) < 12));
  await state('empty');
  await consumer.evaluate(() => window.state('long-labels'));
  for(const width of [320,360,390]) {
    await consumer.setViewportSize({width,height:700});
    const group = consumer.locator('.neu-toggle-group').first();
    await group.evaluate(n=>n.parentElement.style.maxWidth='calc(100vw - 70px)');
    assert.equal(await group.locator('button').count(),4);
    for(const option of await group.locator('button').all()){
      const fits = await option.evaluate(n=>{
        const text = document.createRange();
        text.selectNodeContents(n);
        const box=n.getBoundingClientRect();
        return Array.from(text.getClientRects()).every(t=>t.left>=box.left-1&&t.right<=box.right+1);
      });
      assert.ok(fits);
    }
    assert.equal(await group.locator('button').last().isDisabled(),true);
  }
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/lists.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
