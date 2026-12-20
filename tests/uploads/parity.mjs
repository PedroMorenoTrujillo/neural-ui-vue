import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'uploads/'),
    await mount(b, 'vue', await renderToString(fixture()), 'uploads/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions, {
    dropzone: {
      context: 'Drop files here to add them',
      instruction: 'Drag files here or select them from your device. · Allowed types: .txt · Max size: 10 B',
    },
  });
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('uploads-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const zone = (p) => p.locator('.neu-uploader__dropzone');
  const picker = (p) => p.locator('input[type=file]');
  const file = (name, text = 'abc') => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  const choose =
    (...files) =>
    (p) =>
      picker(p).setInputFiles(files);
  const click = (name) => (p) => p.getByRole('button', { name, exact: true }).first().click();
  const drag = (kind) => (p) =>
    zone(p).evaluate((el, type) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(['Hello'], 'drag.txt', { type: 'text/plain' }));
      el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }));
    }, kind);
  await accessibility('initial', [
    { id: 'label-content-name-mismatch', targets: [['.neu-uploader__dropzone']] },
  ]);
  await step('tab', (p) => zone(p).focus());
  await step('filedialog', async (p) => {
    // Chromium requires a foreground document for a native file picker.
    await p.bringToFront();
    assert.ok(await zone(p).evaluate((el) => el === document.activeElement && document.hasFocus()));
    const [selected] = await Promise.all([
      p.waitForEvent('filechooser'),
      p.keyboard.press('Space'),
    ]);
    await selected.setFiles([file('key.txt')]);
  });
  await step('empty-list', (p) => picker(p).dispatchEvent('change'));
  await step('reset', click('Reset'));
  await step('over', drag('dragover'));
  await step('leave', drag('dragleave'));
  await step('drop', drag('drop'));
  await step('max', choose(file('three.txt')));
  await step('clear', click('Clear'));
  await step('reject', choose(file('bad.jpg'), file('big.txt', '123456789012')));
  await step('mixed', choose(file('valid.txt'), file('error.doc')));
  await step('remove', click('Remove file valid.txt'));
  await state('picker');
  await step('single', choose(file('one.txt')));
  await step('replace', choose(file('other.txt')));
  await state('readonly');
  await state('disabled');
  await state('progress');
  await step('clear-again', click('Clear'));
  await state('upload');
  await step('request', choose(file('sample.txt', '1234567')));
  await step('pause', click('Pause sample.txt'));
  await step('resume', click('Resume sample.txt'));
  const respond = (ok) => (p) => p.evaluate((pass) => window.reply(pass), ok);
  await step('ack', respond(true));
  await step('network-error', respond(false));
  await step('retry', click('Retry upload for sample.txt'));
  await step('middle', respond(true));
  await step('last', respond(true));
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.events.filter((e) => e[0] === 'uploaded').length), 1),
  );
  await step('again', choose(file('cancel.txt')));
  await step('abort', click('Remove file cancel.txt'));
  await both(async (p) => {
    const chunks = await p.evaluate(() =>
      window.events.filter((e) => e[0] === 'chunk' && e[1] === 'sample.txt').map((e) => e.slice(2)),
    );
    assert.deepEqual(chunks, [
      [0, 3, false],
      [0, 3, false],
      [3, 3, false],
      [3, 3, false],
      [6, 1, true],
    ]);
    assert.ok(
      await p.evaluate(() => window.events.some((e) => e[0] === 'abort' && e[1] === 'cancel.txt')),
    );
  });
  await state('normal');
  await step('clear-last', click('Clear'));
  await step('duplicate', (p) =>
    zone(p).evaluate((el) => {
      const dataTransfer = new DataTransfer();
      const file = new File(['a'], 'copy.txt', { type: 'text/plain' });
      dataTransfer.items.add(file);
      for (let i = 0; i < 2; i++)
        el.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }));
    }),
  );
  await both(async (p) =>
    assert.ok(
      await p.evaluate(() =>
        window.events.some((e) => e[0] === 'rejected' && e[1].includes('duplicate')),
      ),
    ),
  );
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/uploads.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
