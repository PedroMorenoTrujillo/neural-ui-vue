import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'cascade/'),
    await mount(b, 'vue', await renderToString(fixture()), 'cascade/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('cascade-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const focus = (p) => p.locator('.neu-cascade-select__trigger').focus();
  const press = (key) => (p) => p.keyboard.press(key);
  const click = (role, name) => (p) => p.getByRole(role, { name, exact: true }).click();
  const open = click('button', 'Category');
  const choice = (label) => (p) => p.getByRole('option').filter({ hasText: label }).click();
  await accessibility('trigger', [
    { id: 'label-content-name-mismatch', targets: [['#neu-cascade-select-0']] },
  ]);
  await step('focus', focus);
  await step('open', press('ArrowDown'));
  await step('end', press('End'));
  await step('wrap', press('ArrowDown'));
  await step('home', press('Home'));
  await step('branch', press('ArrowRight'));
  await step('child', press('ArrowRight'));
  await step('parent', press('ArrowLeft'));
  await step('deep', press('Enter'));
  await step('select', press('Space'));
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.events.find((e) => e[0] === 'selected')?.[1]), 'apple'),
  );
  await step('restore', open);
  await step('back', click('button', 'Back to previous level'));
  await step('root', click('button', 'All options'));
  await step('disabledChoice', (p) =>
    p.getByRole('option').filter({ hasText: 'Locked' }).click({ force: true }),
  );
  await step('pointer', choice('Water'));
  await step('cleared', click('button', 'Clear selection'));
  await step('again', open);
  await step('escape', press('Escape'));
  await step('again2', open);
  await step('outside', (p) => p.mouse.click(1, 1));
  await state('locked');
  await step('read', open);
  await step('ignored', choice('Water'));
  await step('close', press('Escape'));
  await state('disabled');
  await state('custom');
  await step('templates', open);
  await step('customBranch', choice('Food'));
  await step('customChild', choice('Fruit'));
  await step('customSelect', choice('Apple'));
  await step('externalReset', click('button', 'Reset'));
  await state('empty');
  await step('emptyMenu', open);
  await step('closeEmpty', (p) => p.mouse.click(1, 1));
  await state('hidden');
  await state('below');
  await step('above', open);
  await step('closeAbove', press('Escape'));
  await step('blur', press('Tab'));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/cascade.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
