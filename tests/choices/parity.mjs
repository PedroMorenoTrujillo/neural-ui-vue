import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const ctx = {};
  const html = await renderToString(fixture(), ctx);
  assert.ok(ctx.neuStyles.get('listbox').includes('.cdk-drag-placeholder'));
  const sessions = [await mount(b, 'angular', '', 'choices/'), await mount(b, 'vue', html, 'choices/')];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('choices-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const list = (p) => p.getByRole('listbox'),
    opts = (p) => p.locator('.neu-listbox__option'),
    input = (p) => p.locator('input');
  const press = (k) => (p) => p.keyboard.press(k);
  await accessibility('initial');
  await step('focus', (p) => list(p).focus());
  await step('down', press('ArrowDown'));
  await step('space', press('Space'));
  await step('range', press('Shift+ArrowDown'));
  await step('end', press('Control+Shift+End'));
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => new FormData(document.forms[0]).getAll('users')), [
      'c',
      'd',
      'e',
    ]),
  );
  await step('all', press('Control+a'));
  await step('none', (p) => p.getByRole('checkbox').click());
  await step('click', (p) => opts(p).first().click());
  await step('more', (p) =>
    opts(p)
      .last()
      .click({ modifiers: ['Shift'] }),
  );
  await step('filter', (p) => input(p).fill('a'));
  await step('empty', (p) => input(p).fill('zz'));
  await step('clear', (p) => input(p).fill(''));
  await step('filterkey', press('ArrowDown'));
  await step('enter', press('Enter'));
  await state('disabled');
  await state('readonly');
  await state('single');
  await step('singlefocus', (p) => list(p).focus());
  await step('last', press('End'));
  await step('home', press('Home'));
  await step('letter', press('d'));
  await step('single-value', press('Enter'));
  await state('drag');
  await step('drop', async (p) => {
    const start = await opts(p).first().boundingBox(),
      end = await opts(p).nth(2).boundingBox();
    await p.mouse.move(start.x + 15, start.y + 8);
    await p.mouse.down();
    await p.mouse.move(end.x + 15, end.y + 10, { steps: 10 });
    await p.mouse.up();
    await p.mouse.move(1, 1);
  });
  await both(async (p) =>
    assert.deepEqual(
      await p.evaluate(() => {
        const [event, detail] = window.events.at(-1);
        return [event, detail.previousIndex, detail.currentIndex];
      }),
      ['drop', 0, 2],
    ),
  );
  await state('virtual');
  await step('virtualscroll', async (p) => {
    await list(p).evaluate((el) => (el.scrollTop = 245));
    await p.waitForTimeout(70);
  });
  await state('lazy');
  await step('lazy-scroll', async (p) => {
    await list(p).evaluate((el) => (el.scrollTop = 520));
    await p.waitForTimeout(70);
  });
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.events.at(-1)[1].reason), 'viewport'),
  );
  await state('slot');
  await step('choose', (p) => opts(p).first().click());
  await step('no-match', (p) => p.getByText('Query').click());
  await step('restore', (p) => p.getByText('Reset').click());
  await state('slot-empty');
  await state('slot-load');
  await both(async (p) => assert.ok((await p.getByText(/Loading/).count()) > 0));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/choices.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
