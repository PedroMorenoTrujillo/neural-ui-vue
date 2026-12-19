import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'values/'),
    await mount(b, 'vue', await renderToString(fixture()), 'values/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('values-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const type = (sel, value) => (p) => p.locator(sel).pressSequentially(value);
  const paste = (sel, value) => (p) =>
    p.locator(sel).evaluate((el, text) => {
      const data = new DataTransfer();
      data.setData('text/plain', text);
      el.dispatchEvent(
        new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }),
      );
    }, value);
  await accessibility('initial');
  await step('password', (p) => p.locator('neu-password input').fill('Neural123!'));
  await step('visible', (p) => p.locator('neu-password button').click());
  await step('numeric', async (p) => {
    await p.locator('neu-input-otp input').first().focus();
    await p.keyboard.type('12');
  });
  await step('paste', paste('neu-input-otp input:nth-child(3)', '34'));
  await both(async (p) => {
    const digits = await p
      .locator('.neu-input-otp__cell')
      .evaluateAll((fields) => fields.map((field) => field.value).join(''));
    assert.equal(digits, '1234');
  });
  await step('backspace', (p) => p.keyboard.press('Backspace'));
  await step('home', (p) => p.keyboard.press('Home'));
  await step('mask', type('neu-input-mask input', '12AZB'));
  await step('delete', (p) => p.keyboard.press('Backspace'));
  await step('star', (p) => p.locator('[role=radio]').nth(2).click());
  await step('arrow', (p) => p.keyboard.press('ArrowRight'));
  await step('clear', (p) => p.keyboard.press('Space'));
  await step('knob', (p) => p.locator('[role=spinbutton]').press('ArrowUp'));
  await step('drag', async (p) => {
    const r = await p.locator('[role=spinbutton]').boundingBox();
    await p.mouse.move(r.x + 40, r.y + 4);
    await p.mouse.down();
    await p.mouse.move(r.x + 75, r.y + 40);
    await p.mouse.up();
  });
  await state('alt');
  await step('alphanumeric', paste('neu-input-otp input:first-child', 'Z9a0'));
  await state('read');
  await step('blocked', (p) => p.locator('[role=spinbutton]').press('ArrowUp'));
  await state('err');
  await state('off');
  await state('hide');
  await state('normal');
  await step('reset', (p) => p.getByText('Reset').click());
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/values.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
