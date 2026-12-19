import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'filters/'),
    await mount(b, 'vue', await renderToString(fixture()), 'filters/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('filters-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('filter');
  const click =
    (name, n = 0) =>
    (p) =>
      p.getByRole('button', { name, exact: true }).nth(n).click();
  const add = click('Add condition');
  const apply = click('Apply filters');
  const select = (n, label) => async (p) => {
    const trigger = p.getByRole('combobox').nth(n);
    await trigger.click();
    await p.getByRole('option', { name: label, exact: true }).click();
    await p.mouse.move(0, 0);
  };
  const input = (value) => (p) => p.locator('.neu-filter-builder__condition input').last().fill(value);
  await step('condition', add);
  await step('input', input('Ana'));
  await step('group', click('Add group'));
  await step('child', click('Add condition', 0));
  await step('or', select(3, 'Any condition'));
  await step('field', select(4, 'Age'));
  await step('number', input('18'));
  await step('range', select(5, 'Between'));
  await step('incomplete', input('20,'));
  await step('blocked', (p) => p.getByRole('button', { name: 'Apply filters' }).press('Enter'));
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.length), 0));
  await step('complete', input('20, 45'));
  await step('apply', apply);
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events[0].children[1].children[0].value), [20, 45]),
  );
  await step('valueless', select(5, 'Is null'));
  await step('remove', click('Remove Field 1', 1));
  await step('prune', apply);
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.at(-1).children.length), 1));
  await step('anotherGroup', click('Add group'));
  await step('removeGroup', click('Remove Filter group 2'));
  await step('reset', click('Reset draft'));
  await state('locked');
  await state('immediate');
  await step('immediateAdd', add);
  await step('immediateInput', input('X'));
  await step('clear', input(''));
  await step('undo', click('Reset draft'));
  await state('custom');
  await step('customized', click('Custom'));
  await step('commit', apply);
  await state('none');
  await step('small', (p) => p.setViewportSize({ width: 360, height: 540 }));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/filters.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
