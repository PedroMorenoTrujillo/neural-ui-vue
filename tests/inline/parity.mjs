import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'inline/'),
    await mount(b, 'vue', await renderToString(fixture()), 'inline/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('inline-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const edit = (p) => p.locator('.neu-inline-editor__display').click();
  const input = (p) => p.locator('.neu-inline-editor__control');
  const key = (k) => (p) => p.keyboard.press(k);
  const click = (name) => (p) => p.getByRole('button', { name, exact: true }).click();
  const save = click('Save value');
  await step('start', edit);
  await accessibility('editing');
  await step('draft', (p) => input(p).fill('B'));
  await step('cancel', key('Escape'));
  await step('again', edit);
  await step('accept', async (p) => {
    await input(p).fill('C');
    await p.keyboard.press('Enter');
  });
  await step('conflict', edit);
  await step('external', (p) => p.evaluate(() => window.change('X')));
  await step('deny', save);
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.at(-2)), ['cancel', 'X']),
  );
  await state('number');
  await step('number-open', edit);
  await step('invalid', (p) => input(p).fill('3x'));
  await step('blocked', key('Enter'));
  await step('valid', (p) => input(p).fill('3.25'));
  await step('save', save);
  await state('blur');
  await step('blur-start', edit);
  await step('blur-save', async (p) => {
    await input(p).fill('Done');
    await p.locator('#out').focus();
  });
  await state('textarea');
  await step('multi', edit);
  await step('newline', async (p) => {
    await p.locator('textarea').fill('Line');
    await p.keyboard.press('Enter');
  });
  await step('submit', key('Control+Enter'));
  await state('select');
  await step('picker', edit);
  await step('dropdown', async (p) => {
    await p.getByRole('combobox').click();
    await p.mouse.move(0, 0);
  });
  await step('pick', (p) => p.getByRole('option').last().click());
  await step('done', save);
  await state('date');
  await step('date-open', edit);
  await step('date-panel', (p) => p.locator('.neu-date-input__open').click());
  await step('date-pick', (p) => p.locator('[data-civil-date="2024-02-20"]').click());
  await both(async (p) =>
    assert.equal(
      await p.getByRole('button', { name: 'Save value' }).evaluate((el) => {
        const r = el.getBoundingClientRect();
        return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).className;
      }),
      'neu-date-input__trigger',
    ),
  );
  await step('date-save', (p) => p.getByRole('button', { name: 'Save value' }).press('Enter'));
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.events.at(-2).value), '2024-02-20'),
  );
  await state('readonly');
  await state('disabled');
  await state('hidden');
  await state('normal');
  await step('last', edit);
  await step('cancel-button', click('Cancel edit'));
  await state('auto');
  await step('edit-auto', (p) => input(p).fill('Unsaved'));
  await step('reset', click('Reset'));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/inline.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
