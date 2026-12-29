import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { browser } from './browser.mjs';
import { currencyDraft, currencyOffset } from '../src/number-input/currency-edit.ts';

const symbols = {
  decimal: ',',
  group: '.',
  minus: '-',
  plus: '+',
  digits: new Map(),
  removableAffixes: ['€'],
};

test('currency pastes keep decimal precision and never concatenate through an affix', () => {
  assert.equal(currencyDraft(' -1.234,50\u00a0€ ', symbols, 2), '-1.234,50');
  assert.equal(currencyDraft('€ 12.50', symbols, 2), '12,50');
  assert.equal(currencyDraft('650,00 €5454', symbols, 2), null);
  assert.equal(currencyDraft('12,345', symbols, 2), null);
  assert.equal(currencyDraft('12,3', symbols, 0), null);
  assert.equal(currencyDraft('12,', symbols, 2), '12,');
  assert.equal(currencyDraft('12,3.4', symbols, 2), null);
  assert.equal(currencyDraft('1 2', symbols, 2), null);
});

test('selection offsets skip group separators, currency symbols and padded zeros', () => {
  const pos = (n) => currencyOffset('$1,234.50', n, '1234.5', '.');
  assert.deepEqual([0, 1, 2, 3, 6, 7, 9].map(pos), [0, 0, 1, 1, 4, 5, 6]);
  assert.equal(currencyOffset('650,00 €', 8, '650', ','), 3);
  assert.equal(currencyOffset('-650,00 €', 2, '-650', ','), 2);
});

test('a currency spinbutton edits the number, formats on commit and preserves its model', async (t) => {
  const fixture = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
      import { createApp, h, ref } from 'vue';
      import { NeuNumberInput } from './dist/neural.js';
      const value=ref(650), props=ref({}), events=[];
      window.reset = (amount,options) => {value.value=amount;props.value=options;events.length=0;};
      window.snapshot = () => ({amount:value.value,events});
      createApp({render:()=>h(NeuNumberInput,{
        label:'Total',formatOptions:{locale:'es-ES',style:'currency',currency:'EUR'},
        ...props.value,value:value.value,
        'onUpdate:value':n=>{value.value=n;events.push(n)},
        onInputDetail:d=>events.push(d),onTouch:()=>events.push('touch')
      })}).mount('main')
    `,
    },
    bundle: true,
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  const b = await browser();
  t.after(() => b.close());
  const page = await b.newPage({ viewport: { width: 390, height: 720 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.setDefaultTimeout(4000);
  await page.route('http://localhost/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<main></main><button id="outside">Done</button>',
    }),
  );
  await page.goto('http://localhost/');
  await page.addStyleTag({ content: readFileSync('dist/neural.css', 'utf8') });
  await page.addScriptTag({ content: fixture.outputFiles[0].text });
  await page
    .context()
    .grantPermissions(['clipboard-write', 'clipboard-read'], { origin: 'http://localhost' });
  const field = page.getByRole('spinbutton', { name: 'Total' });
  const type = (text) => page.keyboard.type(text);
  const press = (key) => page.keyboard.press(key);
  const snapshot = () => page.evaluate(() => window.snapshot());
  const blur = () => page.locator('#outside').focus();
  const reset = async (amount = 650, options = {}) => {
    await blur();
    await page.evaluate(([n, opts]) => window.reset(n, opts), [amount, options]);
  };
  const paste = async (s) => {
    await page.evaluate((s) => navigator.clipboard.writeText(s), s);
    await press('ControlOrMeta+v');
  };
  const euro = (n) =>
    new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);
  assert.equal(await field.inputValue(), euro(650));
  await press('Tab');
  assert.equal(await field.inputValue(), '650');
  assert.equal(await field.getAttribute('aria-valuetext'), euro(650));
  await press('End');
  await type('5454');
  assert.equal(await field.inputValue(), '6505454');
  assert.equal((await snapshot()).amount, 6505454);
  await blur();
  assert.equal(await field.inputValue(), euro(6505454));
  assert.equal((await snapshot()).events.filter((x) => x === 'touch').length, 1);

  await reset();
  await field.click({ position: { x: (await field.boundingBox()).width - 16, y: 18 } });
  await type('5454');
  assert.equal(await field.inputValue(), '6505454');
  await press('Enter');
  assert.equal(await field.inputValue(), euro(6505454));
  await type('2');
  assert.equal(await field.inputValue(), '65054542');

  await reset(650, { min: -20, max: 999, step: 0.25 });
  await field.focus();
  await press('End');
  await press('Shift+Home');
  assert.deepEqual(await field.evaluate((e) => [e.selectionStart, e.selectionEnd]), [0, 3]);
  assert.deepEqual(await snapshot(), { amount: 650, events: [] });
  await type('-1,');
  assert.deepEqual((await snapshot()).events.at(-1), {
    rawText: '-1,',
    state: 'incomplete',
    value: -1,
  });
  await type('25');
  await type('9');
  assert.equal(await field.inputValue(), '-1,25');
  assert.deepEqual((await snapshot()).events.at(-1), {
    rawText: '-1,259',
    state: 'invalid',
    value: -1.25,
  });
  await press('ArrowUp');
  assert.equal(await field.inputValue(), '-1');
  await press('ArrowDown');
  assert.equal((await snapshot()).amount, -1.25);
  await press('Home');
  await press('Delete');
  assert.equal((await snapshot()).amount, 1.25);
  await press('End');
  await press('Backspace');
  assert.equal(await field.inputValue(), '1,2');

  await reset();
  await field.evaluate((e) => e.select());
  await type('54.32');
  assert.equal(await field.inputValue(), '54,32');
  assert.equal((await snapshot()).amount, 54.32);
  await field.selectText();
  await paste('-12.345,67 €');
  assert.equal(await field.inputValue(), '-12345,67');
  assert.equal((await snapshot()).amount, -12345.67);
  await field.selectText();
  await paste('650,00 €5454');
  assert.equal((await snapshot()).amount, -12345.67);
  assert.equal(await field.inputValue(), '-12345,67');
  await field.selectText();
  await press('Backspace');
  assert.equal((await snapshot()).amount, null);
  await type('-');
  await blur();
  assert.equal(await field.inputValue(), '');

  await reset(12345.6, { formatOptions: { locale: 'en-US', style: 'currency', currency: 'USD' } });
  await field.focus();
  assert.equal(await field.inputValue(), '12345.6');
  await press('Home');
  await press('ArrowRight');
  await type('8');
  assert.equal(await field.inputValue(), '182345.6');
  assert.equal(await field.evaluate((e) => e.selectionStart), 2);
  await field.selectText();
  await paste('$1,234.50');
  assert.equal(await field.inputValue(), '1234.50');
  await blur();
  assert.equal(await field.inputValue(), '$1,234.50');
  for (const [initial, key] of [
    [999, 'ArrowUp'],
    [-20, 'ArrowDown'],
  ]) {
    await reset(initial, { min: -20, max: 999, step: 0.25 });
    await field.focus();
    await press(key);
    assert.deepEqual(await snapshot(), { amount: initial, events: [] });
  }
  await reset(650.125, { formatOptions: { locale: 'es-ES', style: 'currency', currency: 'EUR' } });
  await field.focus();
  assert.equal(await field.inputValue(), '650,125');
  await blur();
  assert.equal((await snapshot()).amount, 650.125);
  await reset(650, {
    formatOptions: {
      locale: 'fr-FR',
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 1,
    },
  });
  await field.focus();
  await field.selectText();
  await paste('1\u202f234,5 €');
  assert.equal((await snapshot()).amount, 1234.5);
  await type('6');
  assert.equal(await field.inputValue(), '1234,5');
  await press('Enter');
  await field.selectText();
  await type('0');
  assert.equal((await snapshot()).amount, 0);

  await reset(650, { readonly: true });
  await field.focus();
  await press('End');
  await type('5454');
  assert.equal(await field.inputValue(), euro(650));
  assert.deepEqual(await snapshot(), { amount: 650, events: [] });
  await reset(650, { disabled: true });
  assert.equal(await field.isDisabled(), true);
  assert.equal(await field.inputValue(), euro(650));
  assert.deepEqual(errors, []);
});
