import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'popup/'),
    await mount(b, 'vue', await renderToString(fixture()), 'popup/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('popup-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const open = (s) => step(s, (p) => p.getByText('Details').click()),
    key = (s, k) => step(s, (p) => p.keyboard.press(k)),
    escape = (s) => key(s, 'Escape');
  await open('click');
  await escape('close');
  const menu = (s) => step(s, (p) => p.getByText('Actions').click({ button: 'right' }));
  await menu('show');
  await accessibility('menu');
  await key('down', 'ArrowDown');
  await key('select', 'Enter');
  await step('keyboard', (p) => p.getByText('Actions').press('Shift+F10'));
  await escape('restore');
  for (const s of ['left', 'right', 'top', 'template']) {
    await state(s);
    await open('place' + s);
    await step('backdrop' + s, (p) => p.mouse.click(15, 15));
  }
  await menu('custom');
  await escape('end');
  await state('hover');
  await step('enter', (p) => p.getByText('Details').hover());
  await step('leave', (p) => p.mouse.move(8, 8));
  await state('focus');
  await step('focused', (p) => p.getByText('Details').focus());
  await key('blur', 'Tab');
  await state('edge');
  await step('constrain', (p) =>
    p.getByText('Actions').dispatchEvent('contextmenu', { clientX: 718, clientY: 538 }),
  );
  await both(async (p) => {
    const b = await p.locator('neu-context-menu-overlay').boundingBox();
    assert.ok(b.x + b.width <= 713 && b.y + b.height <= 533);
  });
  await key('typeahead', 'e');
  await key('home', 'Home');
  await key('endKey', 'End');
  await step('outside', (p) => p.mouse.click(10, 10));
  await step('edgeOrigin', (p) => p.getByText('Details').evaluate((el) => (el.style.margin = '0px')));
  await open('atEdge');
  await escape('return');
  await state('off');
  await open('disabled');
  await menu('inactive');
  await state('mobile');
  await both(async (page) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByText('Details').evaluate((el) => {
      el.style.cssText = 'position:fixed;left:35px;top:422.09375px;width:320px;height:34px';
    });
    await page.getByText('Actions').evaluate((el) => {
      el.style.cssText = 'position:fixed;left:43px;top:367.09375px;width:220px;height:30px';
    });
  });
  await step('mobile-popover', (page) => page.getByText('Details').press('Enter'));
  await escape('mobile-close');
  await step('mobile-menu', (page) => page.getByText('Actions').press('Shift+F10'));
  await escape('mobile-restore');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/popup.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
