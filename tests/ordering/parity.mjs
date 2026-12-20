import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'ordering/'),
    await mount(b, 'vue', await renderToString(fixture()), 'ordering/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('ordering-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const button = (p, name) => p.getByRole('button', { name, exact: true });
  const click = (name) => (p) => button(p, name).click();
  const order = (p) => p.locator('.neu-order-list__option');
  const filter = (p) => p.locator('input').first();
  await step('key', async (p) => {
    await order(p).first().focus();
    await p.keyboard.press('Space');
  });
  await step('multi', (p) => order(p).nth(2).click());
  await step('bottom', click('Move selected items to bottom'));
  await step('up', click('Move selected items up'));
  await step('search', (p) => filter(p).fill('a'));
  await step('top', click('Move selected items to top'));
  await step('none', (p) => filter(p).fill('xyz'));
  await step('reset', (p) => filter(p).fill(''));
  await state('fixed');
  await step('controlled', (p) => order(p).first().click());
  await state('drag');
  const drag = async (p, a, b, hold = false) => {
    const one = await a.boundingBox(),
      two = await b.boundingBox();
    const x = one.x + one.width / 2,
      y = one.y + one.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x, y + 8, { steps: 2 });
    await p.mouse.move(two.x + two.width / 2, two.y + two.height / 2, { steps: 14 });
    if (hold) return;
    await p.mouse.up();
    await p.mouse.move(1, 1);
  };
  await step('reorder', (p) =>
    drag(p, p.locator('.cdk-drag:not(.cdk-drag-disabled) .cdk-drag-handle').first(), order(p).last()),
  );
  await step('allowed', (p) => drag(p, p.locator('.cdk-drag-handle').nth(2), order(p).last(), true));
  await step('dropped', async (p) => {
    await p.mouse.up();
    await p.mouse.move(1, 1);
  });
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.events.at(-1).interaction), 'pointer'),
  );
  await state('pick');
  const opts = (p) => p.locator('.neu-pick-list__option');
  await accessibility('pick');
  await step('select', (p) => opts(p).first().click());
  await step('send', click('Move selected items to target'));
  await step('receive', (p) => opts(p).last().click());
  await step('return', click('Move selected items to source'));
  await step('filter', (p) => filter(p).fill('an'));
  await step('sendall', click('Move all visible items to target'));
  await step('clear', (p) => filter(p).fill(''));
  await state('pick-all');
  await step('all', click('Move all items to source'));
  await step('again', (p) => opts(p).last().click());
  await step('first', click('Move Dan up'));
  await step('resend', click('Move selected items to target'));
  await state('pick-drag');
  await step('between', (p) =>
    drag(p, p.locator('.cdk-drag:not(.cdk-drag-disabled) .cdk-drag-handle').first(), opts(p).last()),
  );
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.events.findLast((e) => e.interaction)?.to), 'target'),
  );
  await state('plain');
  // Match the exact Angular 2.5.4 movement barrier before verifying the Vue contract.
  for (const [i, { page }] of sessions.entries()) {
    await page.evaluate(() => { window.disabledRows(); window.state('drag'); });
    const row = () => page.locator('.cdk-drag-handle').nth(1);
    const names = async selector => (await selector.allTextContents()).map(s => s.trim().split(' ')[1]);
    const initial = ['Alba','Bob','Ana','Dan'];
    assert.equal(await order(page).nth(1).isDisabled(), true);
    assert.equal(await button(page,'Move Bob up').isEnabled(), i===1);
    await drag(page, row(), order(page).first());
    assert.deepEqual(await names(order(page)), i ? ['Bob','Alba','Ana','Dan'] : initial);
    if(i) {
      await button(page, 'Move Bob down').press('Enter');
      assert.deepEqual(await names(order(page)),initial);
      await order(page).first().click();
      await button(page, 'Move selected items to bottom').click();
      assert.deepEqual(await names(order(page)),['Bob','Ana','Dan','Alba']);
    }
    await page.evaluate(() => window.state('pick-drag'));
    assert.equal(await opts(page).nth(1).isDisabled(),true);
    await drag(page,row(),opts(page).last());
    const lists = page.locator('.neu-pick-list__column');
    const source = lists.first().locator('.neu-pick-list__option');
    const target = lists.last().locator('.neu-pick-list__option');
    assert.deepEqual(await names(source),i ? ['Alba','Ana','Dan'] : initial);
    if (i) {
      const bob = target.filter({hasText:'Bob'});
      assert.equal(await bob.isDisabled(),true);
      await drag(page, lists.last().locator('.cdk-drag').filter({hasText:'Bob'}).locator('.cdk-drag-handle'),source.first());
      assert.equal(await source.filter({hasText:'Bob'}).isDisabled(),true);
      await filter(page).fill('Bob');
      await button(page,'Move all visible items to target').click();
      assert.equal(await bob.isDisabled(),true);
      await filter(page).fill('');
      assert.deepEqual(await names(source),['Alba','Ana','Dan']);
      await button(page,'Move all visible items to source').click();
      assert.equal(await source.filter({hasText:'Bob'}).isDisabled(),true);
    }
  }
  report.expectedDifferences = { disabledRows: 'Vue permits repositioning and transfer while keeping selection disabled' };
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/ordering.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
