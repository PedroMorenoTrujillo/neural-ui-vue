import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'behaviors/'),
    await mount(b, 'vue', await renderToString(fixture()), 'behaviors/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('behaviors-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const type = (s, value) =>
    step(s, async (p) => {
      // The preceding comparison leaves the second tab in the foreground.
      // Give both native inputs the same focus before dispatching real keys.
      await p.bringToFront();
      const field = p.getByRole('textbox', { name: 'Code' });
      await field.focus();
      assert.equal(await field.evaluate((el) => document.hasFocus() && document.activeElement === el), true);
      await field.pressSequentially(value);
    });
  const expectValue = (value) =>
    both(async (p) => assert.equal(await p.locator('input').inputValue(), value));
  await type('integer', '-21ba');
  await expectValue('-21');
  await step('paste', (p) =>
    p.locator('input').evaluate((el) => {
      el.value = 'oops';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }),
  );
  await expectValue('-21');
  await step('composition', (p) =>
    p.locator('input').evaluate((el) => {
      el.dispatchEvent(new CompositionEvent('compositionstart'));
      el.value = 'あ';
      el.dispatchEvent(new InputEvent('input', { isComposing: true }));
      el.dispatchEvent(new CompositionEvent('compositionend'));
    }),
  );
  await expectValue('-21');
  await state('hex');
  await step('clear', (p) => p.locator('input').fill(''));
  await type('hexValue', 'aB9k');
  await expectValue('aB9');
  await state('custom');
  await step('replace', (p) => p.locator('input').selectText());
  await type('customValue', 'adbac');
  await expectValue('abac');
  await state('validate');
  await type('allow', 'z');
  await step('invalid', (p) => p.evaluate(() => window.validate()));
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.at(-1)), { neuKeyFilter: { pattern: 'int' } }),
  );
  await step('failed', async (p) => {
    await p.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }),
    );
    await p.getByText('Copy').click();
  });
  await step('copied', async (p) => {
    await p.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (text) => window.events.push(text) },
        configurable: true,
      }),
    );
    await p.getByText('Copy').click();
  });
  const ink = async (p, count) =>
    p.getByText('Action').evaluate((el, count) => {
      el.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 20 }));
      const span = el.querySelector('span');
      window.events.push([el.childElementCount, span?.outerHTML]);
      if (el.childElementCount !== count) throw Error('ripple count');
      span?.dispatchEvent(new Event('animationend'));
    }, count);
  await step('pointer', (p) => ink(p, 1));
  await step('key', (p) => p.getByText('Action').press('Enter'));
  await state('disabled');
  await step('blocked', (p) => ink(p, 0));
  await state('enabled');
  const move = (s, y) =>
    step(s, (p) =>
      p.locator('main > div').evaluate((el, y) => (el.style.transform = 'translateY(' + y + 'px)'), y),
    );
  await move('leave', 800);
  await move('enter', 0);
  await step('end', (p) => p.locator('main > div').dispatchEvent('animationend'));
  await state('once');
  await move('retained', 800);
  await step('reduced', (p) => p.emulateMedia({ reducedMotion: 'reduce' }));
  await step('motion', (p) => ink(p, 0));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/behaviors.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
