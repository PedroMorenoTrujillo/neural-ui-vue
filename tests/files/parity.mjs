import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'files/'),
    await mount(b, 'vue', await renderToString(fixture()), 'files/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    // FileManager mounts Uploader only while the upload dialog is open.
    // Keep every other state on the unmodified Angular DOM expectation.
    if (name === 'upload' || name === 'pick') {
      const dropzone = { context: 'Drop files here', instruction: 'Drop or choose files.' };
      await compare('files-' + name, { dropzone });
      for (const [index, { page }] of sessions.entries()) {
        const zone = page.locator('.neu-uploader__dropzone');
        assert.equal(await zone.innerText(), dropzone.instruction);
        const label = index === 0 ? dropzone.context : 'Drop or choose files. Drop files here';
        assert.equal(await page.getByRole('button', { name: label, exact: true }).count(), 1);
      }
    } else {
      await compare('files-' + name);
    }
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('files');
  await both(async (p) =>
    assert.equal(await p.getByRole('button', { name: 'Rename', exact: true }).count(), 2),
  );
  const btn = (name) => (p) => p.getByRole('button', { name, exact: true }).click();
  const fill = (value) => (p) => p.locator('.editor input').fill(value);
  await step('open', btn('readme.txt'));
  await step('folder', btn('Docs'));
  await step('create', btn('New folder'));
  await step('invalid', fill('bad/name'));
  await step('exists', fill('note'));
  await step('valid', fill('  Other '));
  await step('created', btn('Confirm'));
  await step('rename', btn('Rename'));
  await step('escape', (p) => p.keyboard.press('Escape'));
  await step('renameAgain', btn('Rename'));
  await step('edit', fill('Memo'));
  await step('renamed', btn('Confirm'));
  await step('remove', btn('Remove'));
  await step('cancel', btn('Cancel'));
  await step('removeAgain', btn('Remove'));
  await step('removed', btn('Confirm'));
  await step('upload', btn('Upload files'));
  await step('pick', (p) =>
    p
      .locator('input[type=file]')
      .setInputFiles({ name: 'one.txt', mimeType: 'text/plain', buffer: Buffer.from('1') }),
  );
  await step('uploaded', btn('Confirm'));
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.map((e) => e.kind ?? e)), [
      'open',
      'docs',
      'create',
      'rename',
      'remove',
      'upload',
    ]),
  );
  await step('root', btn('Files'));
  await step('readonly', btn('Locked'));
  await step('up', btn('Files'));
  await state('locked');
  await state('cycle');
  await state('absent');
  await state('nested');
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/files.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
