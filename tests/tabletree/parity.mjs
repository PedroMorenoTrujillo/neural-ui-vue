import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tabletree/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tabletree/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    const id = 'tabletree-' + name;
    await compare(report.states.some((s) => s.step === id) ? id + '-repeat' : id);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const key = (s, k) => step(s, (p) => p.keyboard.press(k)),
    rows = 'tr[data-node-key]';
  await accessibility('treegrid');
  await step('focus', (p) => p.locator(rows).first().focus());
  await key('expand', 'ArrowRight');
  await key('child', 'ArrowRight');
  await key('select', 'Space');
  await key('next', 'ArrowDown');
  await key('range', 'Shift+Space');
  await key('parent', 'ArrowLeft');
  await key('collapse', 'ArrowLeft');
  await step('toggle', (p) => p.locator('.neu-tree-table2__expander').first().click());
  await step('all', (p) => p.locator('thead .neu-checkbox').first().click());
  await step('sort', (p) => p.locator('.neu-tree-table2__sort').first().click());
  await step('search', (p) => p.locator('[type=search]').fill('First'));
  await step('reset', (p) => p.locator('[type=search]').fill(''));
  const editor = '[data-tree-editor]';
  const edit = (s) =>
    step(s, async (p) => {
      await p.locator('tbody td[data-column-id="name"]').first().dblclick();
      await p.locator(editor).first().waitFor();
    });
  await edit('editing');
  await step('invalidName', (p) => p.locator(editor).fill('Bad'));
  await key('validate', 'Enter');
  await step('draft', (p) => p.locator(editor).fill('Updated'));
  await key('commit', 'Enter');
  await edit('again');
  await key('cancelEdit', 'Escape');
  await state('row');
  await edit('rowEdit');
  await step('field', (p) => p.locator(editor).last().fill('42'));
  await step('saveRow', (p) => p.getByText('Save', { exact: true }).last().click());
  await state('plain');
  await step('context', (p) => p.locator(rows).first().click({ button: 'right' }));
  await key('action', 'Enter');
  await state('layout');
  await state('invalid');
  await state('explicit');
  await step('filterDraft', (p) => p.locator('.neu-tree-table2__filter').first().fill('Child'));
  await key('filterCommit', 'Tab');
  await step('unfilter', async (p) => {
    await p.locator('.neu-tree-table2__filter').first().fill('');
    await p.keyboard.press('Tab');
  });
  await state('single');
  await state('plain');
  await state('empty');
  await state('loading');
  await state('error');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tabletree.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
