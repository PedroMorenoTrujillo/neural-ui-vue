import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'suggest/'),
    await mount(b, 'vue', await renderToString(fixture()), 'suggest/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('suggest-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const field = (p) => p.getByRole('combobox');
  const fill = (t) => (p) => field(p).fill(t);
  const key = (k) => (p) => field(p).press(k);
  const button = (name) => (p) => p.getByRole('button', { name, exact: true }).click();
  const drop = button('Show suggestions');
  const clear = button('Clear value');
  const out = (p) => p.mouse.click(715, 520);
  await accessibility('initial');
  await step('focus', (p) => field(p).focus());
  await step('query', fill('al'));
  await step('down', key('ArrowDown'));
  await step('end', key('End'));
  await step('home', key('Home'));
  await step('again', key('ArrowDown'));
  await step('choose', key('Enter'));
  await both(async (p) => assert.equal(await field(p).inputValue(), 'Alicante'));
  await step('blur', out);
  await step('dropdown', drop);
  await step('hover', (p) => p.getByRole('option', { name: 'Berlin' }).hover());
  await step('pointer', (p) => p.getByRole('option', { name: 'Berlin' }).click());
  await step('clear', clear);
  await step('bad', fill('Not a city'));
  await step('strict', out);
  await both(async (p) => assert.equal(await field(p).inputValue(), ''));
  await state('free');
  await step('freeText', fill('New city'));
  await step('persist', out);
  await both(async (p) => assert.equal(await field(p).inputValue(), 'New city'));
  await step('delete', fill(''));
  await step('composition', (p) =>
    field(p).evaluate((el) => {
      el.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
      el.value = 'To';
      el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    }),
  );
  await step('commit', (p) =>
    field(p).evaluate((el) => {
      el.value = 'Tokyo';
      el.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'Tokyo' }));
      el.dispatchEvent(new InputEvent('input', { bubbles: true }));
    }),
  );
  await step('escape', key('Escape'));
  await state('read');
  await step('reset', button('Reset'));
  await state('disabled');
  await state('group');
  await step('grouped', drop);
  await step('pick', (p) => p.getByRole('option').filter({ hasText: 'Berlin' }).click());
  await step('icon', clear);
  await step('empty', fill('???'));
  await step('exit', out);
  await state('loading');
  await state('remote');
  await step('request', fill('ABC'));
  await state('response');
  await step('outside', out);
  await state('virtual');
  await step('virtualOpen', drop);
  await step('scroll', (p) =>
    p.locator('.neu-autocomplete__list').evaluate((el) => (el.scrollTop = 500)),
  );
  await step('virtualEnd', key('End'));
  await step('close', key('Escape'));
  await state('lazy');
  await step('lazyQuery', fill('Z'));
  await state('lazyResponse');
  await step('lazyClose', key('Escape'));
  await state('delay');
  await step('debounce', async (p) => {
    const before = await p.evaluate(() => window.events.length);
    await field(p).evaluate((el) => {
      for (const t of ['B', 'Be', 'Ber']) {
        el.value = t;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    await p.waitForFunction(
      (n) => window.events.slice(n).some((e) => e[0] === 'request' && e[1].query === 'Ber'),
      before,
    );
    assert.equal(
      await p.evaluate((n) => window.events.slice(n).filter((e) => e[0] === 'request').length, before),
      1,
    );
  });
  await step('byTab', async (p) => {
    await key('ArrowDown')(p);
    await key('Tab')(p);
  });
  await state('error');
  await state('plain');
  await both(async (p) =>
    assert.ok(
      await p.evaluate(() => window.events.some((x) => x[0] === 'request' && x[1].query === 'ABC')),
    ),
  );
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/suggest.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
