import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'select/'),
    await mount(b, 'vue', await renderToString(fixture()), 'select/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('select-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const trigger = (p) => p.locator('[role=combobox]');
  const press = (s, key) =>
    step(s, async (p) => {
      await p.mouse.move(0, 0);
      await trigger(p).press(key);
    });
  const click = (s, selector) => step(s, (p) => p.locator(selector).first().click());
  const filter = (s, value) => step(s, (p) => p.locator('input[type=search]').fill(value));
  const form = (expected) =>
    both(async (p) =>
      assert.equal(await p.evaluate(() => new FormData(document.forms[0]).get('cities')), expected),
    );
  await accessibility('initial');
  await press('open', 'ArrowDown');
  await filter('filtered', 'al');
  await click('all', '.neu-select__toggle-all-input');
  await form('[1,3]');
  await filter('none', 'zz');
  await filter('again', '');
  await click('full', '.neu-select__toggle-all-input');
  await form('[1,3,4]');
  await press('escape', 'Escape');
  await click('remove', '.neu-select__chip-remove');
  await click('clear', '.neu-select__clear');
  await form('[]');
  await state('limit');
  await press('limitOpen', 'Enter');
  await press('first', 'Enter');
  await press('end', 'End');
  await press('blocked', 'Enter');
  await form('[1]');
  await press('home', 'Home');
  await press('letter', 'g');
  await press('tab', 'Tab');
  await state('read');
  await press('readOpen', 'ArrowDown');
  await press('ignored', 'Enter');
  await press('close', 'Escape');
  await state('disabled');
  await form(null);
  await state('error');
  await state('groups');
  await press('groupOpen', 'Enter');
  await filter('emptyGroup', 'zz');
  await filter('resetFilter', '');
  await click('rome', '[role=option]:last-child');
  await step('reset', (p) => p.getByText('Reset', { exact: true }).evaluate((el) => el.click()));
  await form('[1,7]');
  await state('empty');
  await press('emptyOpen', 'Enter');
  await state('loading');
  await press('loadingClose', 'Escape');
  await state('lazy');
  await press('load', 'ArrowDown');
  await filter('request', 'ab');
  await filter('restart', '');
  await press('lazyClose', 'Escape');
  await state('virtual');
  await press('virtualOpen', 'ArrowDown');
  await press('page', 'PageDown');
  await press('last', 'End');
  await both(async (p) =>
    assert.equal(await trigger(p).getAttribute('aria-activedescendant'), 'neu-select-0-option-49'),
  );
  await press('previous', 'PageUp');
  await press('virtualClose', 'Escape');
  await state('single');
  await press('simpleOpen', 'Enter');
  await click('choose', '[role=option]');
  await form('1');
  await state('custom');
  await press('slots', 'ArrowDown');
  await click('customSearch', '.neu-select__search button');
  await press('slotClose', 'Escape');
  await state('controlled');
  await press('proposal', 'Escape');
  await state('done');
  await both(async (p) =>
    assert.deepEqual(
      await p.evaluate(() =>
        window.events.filter((e) => e[0] === 'request').map(([, r]) => [r.requestId, r.query, r.reason]),
      ),
      [
        [1, '', 'initial'],
        [2, 'ab', 'query'],
        [3, '', 'query'],
      ],
    ),
  );
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/select.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
