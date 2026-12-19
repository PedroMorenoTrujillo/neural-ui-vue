import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'hierarchy/'),
    await mount(b, 'vue', await renderToString(fixture()), 'hierarchy/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('hierarchy-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const node = (p, n) => p.locator('[data-neu-tree-index="' + n + '"]');
  const press = (k) => (p) => p.keyboard.press(k);
  const search = (text) => (p) => p.getByRole('searchbox').fill(text);
  await accessibility('initial');
  await step('focus', (p) => node(p, 0).focus());
  await step('expand', press('ArrowRight'));
  await step('child', press('ArrowRight'));
  await step('select', press('Space'));
  await step('activate', press('Enter'));
  await step('next', press('ArrowDown'));
  await step('parent', press('ArrowLeft'));
  await step('last', press('End'));
  await step('request', press('ArrowRight'));
  await step('first', press('Home'));
  await step('typeahead', press('b'));
  await step('filter', search('Orange'));
  await step('absent', search('None'));
  await step('restore', search(''));
  await state('retry');
  await step('load', (p) => p.locator('.neu-tree__retry').click());
  await state('loading');
  await state('check');
  await step('checkbox', (p) => p.locator('.neu-checkbox__box').nth(1).click());
  await step('mixed', (p) => p.locator('.neu-checkbox__box').first().click());
  await step('reject', (p) => p.locator('.neu-checkbox__box').nth(2).click());
  await state('custom');
  await step('pointer', (p) => p.locator('.neu-tree__content').nth(1).click());
  await state('reorder');
  const drag = (p) => p.getByRole('button', { name: 'Move Apple', exact: true });
  const drop = (p) => p.getByRole('button', { name: 'Place after Banana', exact: true });
  await step('start', (p) => drag(p).press('Space'));
  await step('cancel', (p) => drag(p).press('Escape'));
  await step('again', (p) => drag(p).press('Enter'));
  await step('move', (p) => drop(p).press('Enter'));
  await step('dragging', async (p) => {
    const a = await drag(p).boundingBox();
    await p.mouse.move(a.x + 5, a.y + 5);
    await p.mouse.down();
    await p.mouse.move(a.x + 12, a.y + 5);
    const b = await drop(p).boundingBox();
    await p.mouse.move(b.x + 12, b.y + 2, { steps: 10 });
  });
  await step('dropped', (p) => p.mouse.up());
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.events.filter((e) => e[0] === 'move').length), 2),
  );
  await state('virtual');
  await step('virtualStart', (p) => node(p, 0).focus());
  await step('virtualEnd', press('End'));
  await step('virtualHome', press('Home'));
  await step('scroll', (p) => p.getByRole('tree').evaluate((el) => (el.scrollTop = 500)));
  await state('invalid');
  await state('empty');
  await both(async (p) =>
    assert.ok(
      await p.evaluate(() =>
        ['selection', 'expanded', 'action', 'request', 'move'].every((kind) =>
          window.events.some((x) => x[0] === kind),
        ),
      ),
    ),
  );
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/hierarchy.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
