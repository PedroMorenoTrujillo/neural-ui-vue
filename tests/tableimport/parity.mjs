import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tableimport/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tableimport/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions, {
    dropzone: {
      context: 'Import data',
      instruction: 'Drop or select a file. · Formats: .csv,.tsv,.xlsx',
    },
  });
  const step = async (name, action) => {
    if (action) await both(action);
    const id = 'tableimport-' + name;
    await compare(report.states.some((s) => s.step === id) ? id + '-repeat' : id);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const file = (name, body) => (p) =>
    p
      .locator('input[type=file]')
      .setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(body) });
  const clear = (p) => p.getByRole('button', { name: 'Clear', exact: true }).click();
  const confirm = (p) => p.getByRole('button', { name: 'Import', exact: true }).click();
  await state('locked');
  await state('edit');
  await step('unsupported', file('bad.xml', ''));
  await step('malformed', file('invalid.csv', 'name,age\nName'));
  await step('clear', clear);
  await step('oversize', file('too.csv', Buffer.alloc(2097153)));
  await step('clear2', clear);
  await step('valid', file('test.csv', 'name;Age\n"Lee; Chu";24\n"Sam";36'));
  await accessibility('preview', [
    { id: 'label-content-name-mismatch', targets: [['.neu-uploader__dropzone']] },
  ]);
  await step('imported', confirm);
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events[0]), [
      { name: 'Lee; Chu', age: '24' },
      { name: 'Sam', age: '36' },
    ]),
  );
  await step('clear3', clear);
  await step('invalidRow', file('input.tsv', 'Name\tage\na\t1\nb\t2\nc\t3\nd\t4\ne\t5\n\tbad'));
  await state('read');
  await state('edit');
  const correct = (value) => (p) => p.locator('.mapping input').fill(value);
  await step('name', correct('f'));
  await step('apply', (p) => p.keyboard.press('Enter'));
  await step('age', correct('6'));
  await step('fixed', (p) => p.getByRole('button', { name: 'Apply correction' }).click());
  await step('six', confirm);
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.at(-1)[5]), { name: 'f', age: '6' }),
  );
  await step('clear4', clear);
  await step('unmapped', file('unknown.csv', 'Person,Age\nAna,20'));
  const trigger = (p) => p.getByRole('combobox').first();
  await step('hover', (p) => trigger(p).hover());
  const open = async (p) => {
    await trigger(p).click();
    await p.locator('.cdk-overlay-backdrop').waitFor();
    const box = await trigger(p).boundingBox();
    await p.mouse.move(box.x + box.width / 2 + 1, box.y + box.height / 2);
  };
  const choose = (label) => (p) => p.getByRole('option', { name: label }).click();
  await step('choices', open);
  await step('duplicate', choose('2 · Age'));
  await step('choices2', open);
  await step('assigned', choose('1 · Person'));
  await step('clear5', clear);
  const { serializeNeuTableXlsx } =
    await import('../../src/table/internal/features/export/neu-table-xlsx-export.ts');
  const { bytes } = serializeNeuTableXlsx({
    columns: [{ header: 'Name' }, { header: 'Age' }],
    rows: [['Eva', 32]],
  });
  await step('workbook', file('example.xlsx', bytes));
  await step('excel', confirm);
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.at(-1)), [{ name: 'Eva', age: '32' }]),
  );
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tableimport.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
