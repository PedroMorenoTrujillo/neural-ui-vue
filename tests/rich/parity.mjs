import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'rich/'),
    await mount(b, 'vue', await renderToString(fixture()), 'rich/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('rich-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const editor = (p) => p.getByRole('textbox');
  const click = (name) => (p) => p.getByRole('button', { name, exact: true }).click();
  const select = (p) =>
    editor(p).evaluate((el) => {
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
    });
  await accessibility('rich', [
    { id: 'label-content-name-mismatch', targets: [['button[title="Numbered list"]']] },
  ]);
  await step('focus', (p) => editor(p).focus());
  await step('preview', (p) => p.locator('summary').click());
  await step('close', (p) => p.locator('summary').click());
  await step('fill', (p) => editor(p).fill('Test'));
  for (const label of [
    'Bold',
    'Italic',
    'Underline',
    'Clear formatting',
    'Bullet list',
    'Numbered list',
  ]) {
    await step(label.replaceAll(' ', ''), async (p) => {
      await select(p);
      await click(label)(p);
    });
  }
  await step('variable', click('{name}'));
  await step('commit', click('Outside'));
  const paste = (mime, data) => async (p) => {
    await select(p);
    return editor(p).evaluate(
      (el, [mime, data]) => {
        const clipboardData = new DataTransfer();
        if (mime.startsWith('image/'))
          clipboardData.items.add(
            new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], 'local.png', { type: mime }),
          );
        else clipboardData.setData(mime, data);
        el.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData, cancelable: true, bubbles: true }),
        );
      },
      [mime, data],
    );
  };
  await step('plain', paste('text/plain', 'One\nTwo & Three'));
  await step(
    'markup',
    paste('text/html', '<p class="note"><strong>Title</strong><button>Remove</button></p>'),
  );
  await both(async (p) => assert.equal(await editor(p).innerText(), 'Title'));
  await step('oversize', paste('image/png', Buffer.alloc(500).toString('base64')));
  const png =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  await step('image', paste('image/png', png));
  await both((p) =>
    p.evaluate((src) => {
      window.prompt = (label) =>
        ({
          'Image URL': 'data:image/png;base64,' + src,
          'Alternative text': 'Local',
          'Link URL': 'https://example.org',
          'Link text': 'Local link',
        })[label];
    }, png),
  );
  await step('link', click('Add link'));
  await step('url', click('Add image by URL'));
  await step('exit', click('Outside'));
  await step('reset', click('Reset'));
  for (const name of ['locked', 'disabled', 'error', 'hidden', 'small', 'large', 'empty'])
    await state(name);
  await both(async (p) =>
    assert.ok(
      await p.evaluate(
        () =>
          window.events.some((x) => x[0] === 'rejected') && window.events.some((x) => x[0] === 'commit'),
      ),
    ),
  );
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/rich.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
