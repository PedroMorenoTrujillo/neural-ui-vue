import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

const b = await browser();
try {
  const html = await renderToString(fixture());
  assert.match(html, /neu-input-0/);
  const sessions = [
    await mount(b, 'angular', '', 'controls/'),
    await mount(b, 'vue', html, 'controls/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('controls-' + name);
  };
  const state = (name) => step(name, (p) => p.evaluate((n) => window.state(n), name));
  const input = (p) => p.locator('input');
  const button = (p) => p.locator('button[neu-button]').first();
  await step('mount');
  await accessibility('controls');
  await step('focus', (p) => p.getByText('Focus').click());
  await step('fill', (p) => input(p).fill('Madrid'));
  await step('reset', (p) => p.getByText('Reset').evaluate((el) => el.click()));
  await step('click', (p) => button(p).click());
  await step('submit', (p) => p.getByText('Enviar').click());
  await state('detailed');
  await step('keyboard', (p) => button(p).press('Enter'));
  await state('invalid');
  await step('blocked', (p) => button(p).dispatchEvent('click'));
  await state('busy');
  await step('readonly', async (p) => {
    await input(p).focus();
    await p.keyboard.type('x');
    await button(p).dispatchEvent('click');
  });
  await state('locked');
  await state('hidden');
  await state('initial');
  await step('external', (p) => p.evaluate(() => window.write('Lugo')));
  await step('autofill', (p) =>
    input(p).evaluate((el) => {
      el.value = 'Vigo';
      el.dispatchEvent(new AnimationEvent('animationstart', { animationName: 'neu-autofill-start' }));
    }),
  );
  await step('ime', (p) =>
    input(p).evaluate((el) => {
      el.dispatchEvent(new CompositionEvent('compositionstart'));
      el.value = 'に';
      el.dispatchEvent(new InputEvent('input', { isComposing: true }));
      el.value = '日本';
      el.dispatchEvent(new CompositionEvent('compositionend', { data: '日本' }));
      el.dispatchEvent(new InputEvent('input'));
    }),
  );
  for (const { page, errors } of sessions) {
    assert.deepEqual(await page.evaluate(() => window.events), [
      'Madrid',
      'touch',
      'click',
      'submit',
      'click',
      'touch',
      'Vigo',
      '日本',
    ]);
    assert.deepEqual(errors, []);
  }
  // Chromium on Android can commit composition without a trailing input event.
  const vuePage = sessions[1].page;
  const field = input(vuePage);
  const ime = await vuePage.context().newCDPSession(vuePage);
  for (const action of ['commit', 'blur', 'external']) {
    await field.fill('');
    await field.focus();
    for (const text of ['Ma', 'Maña', 'Mañana']) {
      await ime.send('Input.imeSetComposition', {text, selectionStart:text.length, selectionEnd:text.length});
    }
    assert.equal(await field.inputValue(), 'Mañana');
    if (action === 'commit') await ime.send('Input.insertText', {text:'Mañana'});
    if (action === 'external') await vuePage.evaluate(() => window.write('Madrid'));
    await field.blur();
    assert.equal(await field.inputValue(), action === 'external' ? 'Madrid' : 'Mañana');
  }
  assert.equal(await vuePage.evaluate(() => window.events.filter(e => e === 'Mañana').length), 2);
  assert.deepEqual(sessions[1].errors, []);
  writeFileSync('.parity/controls.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
