import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'trees/'),
    await mount(b, 'vue', await renderToString(fixture()), 'trees/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('trees-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const trigger = (p) => p.locator('.neu-tree-select__trigger');
  const open = (p) => trigger(p).click();
  const press = (key) => (p) => p.keyboard.press(key);
  const search = (text) => (p) => p.getByRole('searchbox').fill(text);
  const item = (name) => (p) => p.getByRole('treeitem').filter({ hasText: name }).click();
  const expand = (name) => (p) =>
    p.getByRole('treeitem').filter({ hasText: name }).locator('.neu-tree-select__twisty').click();
  await accessibility('trigger');
  await step('open', open);
  await step('focus', press('ArrowDown'));
  await step('expand', press('ArrowRight'));
  await step('child', press('ArrowDown'));
  await step('fruit', press('ArrowRight'));
  await step('apple', press('ArrowDown'));
  await step('selected', press('Enter'));
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.events.find((e) => e[0] === 'selected')?.[1]), 'apple'),
  );
  await step('again', open);
  await step('search', search('berry'));
  await step('choose', item('Berry'));
  await step('cleared', (p) => p.locator('.neu-tree-select__clear').click());
  await step('reset', (p) => p.getByText('Reset').click());
  await state('multi');
  await step('multiple', open);
  await accessibility('multiple', [
    {
      id: 'aria-valid-attr-value',
      targets: Array.from({ length: 8 }, (_, i) => ['button[data-neu-tree-select-index="' + i + '"]']),
    },
  ]);
  await step('all', item('Food'));
  await step('one', item('Apple'));
  await step('mixed', item('Meat'));
  await step('collapsed', expand('Food'));
  await step('lazy', expand('More'));
  await both(async (p) =>
    assert.equal(
      await p.evaluate(() => window.events.find((e) => e[0] === 'request')?.[1].parentKey),
      'lazy',
    ),
  );
  await step('lazyClosed', expand('More'));
  await step('escape', press('Escape'));
  await state('custom');
  await step('slots', open);
  await step('empty', search('missing'));
  await step('matches', search('Water'));
  await step('customSelected', item('Water'));
  await step('customAgain', open);
  await step('outside', (p) => p.mouse.click(1, 1));
  await step('reset2', (p) => p.getByText('Reset').click());
  await state('read');
  await step('locked', open);
  await step('ignore', item('Water'));
  await step('out', press('Escape'));
  await state('off');
  await state('virtual');
  await step('window', (p) => trigger(p).press('ArrowUp'));
  await step('first', press('Home'));
  await step('end', press('End'));
  await step('scroll', (p) =>
    p.locator('.neu-tree-select__viewport').evaluate((el) => (el.scrollTop = 720)),
  );
  await step('dismiss', press('Escape'));
  await both(async (p) =>
    assert.ok(await p.evaluate(() => window.events.some((e) => e[0] === 'range'))),
  );
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/trees.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
