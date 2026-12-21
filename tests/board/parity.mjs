import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'board/'),
    await mount(b, 'vue', await renderToString(fixture()), 'board/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('board-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const card = (p, id = 'a') => p.locator('[data-neu-kanban-card-id="' + id + '"]');
  const trigger = (p) => p.locator('[data-neu-kanban-move-trigger-card-id="a"]');
  const press = (key) => (p) => card(p).press(key);
  await accessibility('board', [
    { id: 'color-contrast', targets: [['.neu-kanban__wip']] },
    {
      id: 'label-content-name-mismatch',
      targets: [['article[aria-label="Write, Todo, posición 1 de 2"]']],
    },
  ]);
  await step('focus', (p) => card(p).focus());
  await step('select', press('Space'));
  await step('end', press('End'));
  await step('reorder', press('Enter'));
  await step('choose', press('Enter'));
  await step('right', press('ArrowRight'));
  await step('transfer', press('Space'));
  await step('again', press('Space'));
  await step('down', press('ArrowDown'));
  await step('cancel', press('Escape'));
  await step('disabled', (p) => card(p, 'b').press('Enter'));
  await step('controls', (p) => trigger(p).click());
  await step('action', (p) => p.locator('.neu-kanban__move-actions button').last().click());
  await step('menu', (p) => card(p).click());
  await step('escape', (p) => p.locator('.neu-kanban__move-actions button').last().press('Escape'));
  await step('open', (p) => trigger(p).click());
  await step('outside', (p) => p.mouse.click(1, 1));
  await state('rtl');
  await step('begin', press('Space'));
  await step('reverse', press('ArrowLeft'));
  await step('rtlMove', press('Enter'));
  await state('compact');
  await step('lang', (p) => p.evaluate(() => (document.documentElement.lang = 'en')));
  await state('normal');
  const move = async (p, id) => {
    const a = await card(p).boundingBox(),
      b = await card(p, id).boundingBox();
    await p.mouse.move(a.x + 20, a.y + 15);
    await p.mouse.down();
    await p.mouse.move(a.x + 30, a.y + 25);
    await p.mouse.move(b.x + 25, b.y + 30, { steps: 10 });
  };
  await step('drag', (p) => move(p, 'b'));
  await step('drop', (p) => p.mouse.up());
  await step('cross', (p) => move(p, 'c'));
  await step('finish', (p) => p.mouse.up());
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.map((e) => e.kind)), [
      'reorder',
      'transfer',
      'transfer',
      'transfer',
      'reorder',
      'transfer',
    ]),
  );
  const touchBoard = await mount(b, 'vue', await renderToString(fixture()), 'board/');
  await touchTransfers(touchBoard.page);
  assert.deepEqual(touchBoard.errors, []);
  await state('duplicate');
  await state('card');
  await state('empty');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/board.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}

// The fixture leaves the model unchanged so each gesture starts on the same board.
async function touchTransfers(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.locator('.neu-kanban').evaluate((el) => (el.scrollLeft = 125));
  const box = async (id) => page.locator('[data-neu-kanban-card-id="' + id + '"]').boundingBox();
  const a = await box('a');
  const c = await box('c');
  const touch = (type, x, y) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x == null ? [] : [{ x, y, id: 1 }],
    });
  const start = a.x + a.width - 44;
  const end = c.x + 44;
  const y = c.y + 16;
  assert.ok(start > 0 && end < 360);
  for (const finish of ['touchCancel', 'touchEnd', 'touchEnd']) {
    await touch('touchStart', start, y);
    await touch('touchMove', start + 12, y);
    await touch('touchMove', end, y);
    const preview = page.locator('.cdk-drag-preview');
    assert.equal(await page.locator('#done .cdk-drag-placeholder').count(), 1);
    const before = await preview.boundingBox();
    await touch('touchMove', end + 20, y);
    assert.ok((await preview.boundingBox()).x > before.x, 'drag stopped at column boundary');
    await touch(finish);
    assert.equal(await page.locator('.cdk-drag-preview,.cdk-drag-placeholder,.cdk-drop-list-dragging').count(), 0);
    if (finish === 'touchCancel') assert.equal(await page.evaluate(() => window.events.length), 0);
  }
  const transfer = { kind: 'transfer', cardId: 'a', fromColumnId: 'todo', toColumnId: 'done', fromIndex: 0, toIndex: 0 };
  assert.deepEqual(await page.evaluate(() => window.events), [transfer, transfer]);
}
