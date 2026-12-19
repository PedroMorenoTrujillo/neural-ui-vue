import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'transfers/'),
    await mount(b, 'vue', await renderToString(fixture()), 'transfers/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    const id = 'transfers-' + name;
    await compare(report.states.some((s) => s.step === id) ? id + '-repeat' : id);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const key = (s, sel, k) => step(s, (p) => p.locator(sel).press(k)),
    src = '[aria-label=Move]',
    target = '[aria-label=Destination]';
  await key('start', src, 'Space');
  await key('drop', target, 'Enter');
  await key('restart', src, 'Enter');
  await key('cancel', target, 'Escape');
  await state('wrong');
  await key('ineligible', src, 'Space');
  await key('ignored', target, 'Enter');
  await key('cancelSource', src, 'Escape');
  await state('reject');
  await key('predicate', src, 'Space');
  await state('off');
  await state('locked');
  await state('disabled');
  await state('keyboard');
  await state('off');
  await state('enabled');
  const pointer = (s, x, y) => step(s, (p) => p.mouse.move(x, y));
  await step('press', async (p) => {
    await p.mouse.move(17, 15);
    await p.mouse.down();
  });
  await pointer('lift', 45, 22);
  await pointer('over', 190, 35);
  await step('release', (p) => p.mouse.up());
  await both(async (p) =>
    assert.deepEqual(
      await p.evaluate(() => window.events.slice(-2).map(([name, e]) => [name, e.cancelled ?? null])),
      [
        ['end', true],
        ['target', null],
      ],
    ),
  );
  for (const mode of ['vertical', 'unsorted', 'horizontal']) {
    await state(mode);
    await step('sort' + mode, async (p) => {
      await p.mouse.move(17, 15);
      await p.mouse.down();
      await p.mouse.move(24, 16);
      await p.mouse.move(mode === 'horizontal' ? 62 : 22, mode === 'horizontal' ? 16 : 37);
    });
    await step('end' + mode, (p) => p.mouse.up());
  }
  await accessibility('idle');
  await step('freeStart', async (p) => {
    await p.mouse.move(17, 135);
    await p.mouse.down();
    await p.mouse.move(30, 145);
  });
  await pointer('freeMove', 64, 165);
  await step('freeEnd', (p) => p.mouse.up());
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/transfers.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
