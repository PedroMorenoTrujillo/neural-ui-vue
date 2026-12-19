import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'pdfsuite/'),
    await mount(b, 'vue', await renderToString(fixture()), 'pdfsuite/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('pdfsuite-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const button = (name) => (p) => p.getByRole('button', { name, exact: true }).click();
  const ready = (p, text) =>
    p.waitForFunction((t) => document.querySelector('canvas').textContent === t, text);
  const open = (mode) => async (p) => {
    await p.evaluate((m) => window.state(m), mode);
    await ready(p, 'First');
  };
  await step('bytes', open('bytes'));
  await accessibility('viewer');
  await step('next', async (p) => {
    await button('Next')(p);
    await ready(p, 'Second');
  });
  await step('prev', async (p) => {
    await button('Previous')(p);
    await ready(p, 'First');
  });
  await step('zoom', async (p) => {
    await button('Zoom in')(p);
    await ready(p, 'First');
  });
  await step('reduce', async (p) => {
    await button('Zoom out')(p);
    await ready(p, 'First');
  });
  await step('search', button('Search document'));
  await step('query', (p) => p.getByRole('textbox').fill('secOND'));
  await step('match', async (p) => {
    await p.keyboard.press('Enter');
    await ready(p, 'Second');
  });
  await step('none', async (p) => {
    await p.getByRole('textbox').fill('unknown');
    await button('Find next')(p);
    await p.getByText('No results').waitFor();
  });
  await step('escape', (p) => p.keyboard.press('Escape'));
  await step('download', async (p) => {
    const done = p.waitForEvent('download');
    await button('Download')(p);
    const d = await done;
    assert.equal(d.suggestedFilename(), 'fixture.pdf');
    assert.deepEqual(
      (await import('node:fs')).readFileSync(await d.path()),
      Buffer.from((await import('./cases.ts')).data.bytes),
    );
    await d.delete();
  });
  await step('print', async (p) => {
    await p.evaluate(() => {
      const append = document.body.append.bind(document.body);
      document.body.append = (...nodes) => {
        const frame = nodes[0];
        if (!(frame instanceof HTMLIFrameElement) || !frame.src.startsWith('blob:'))
          return append(...nodes);
        document.body.append = append;
        Object.defineProperty(frame, 'contentWindow', {
          value: { print: () => window.events.push(['print', frame.hidden]) },
        });
        frame.dispatchEvent(new Event('load'));
      };
    });
    await button('Print')(p);
    assert.deepEqual(await p.evaluate(() => window.events.at(-1)), ['print', true]);
  });
  for (const i of [1, 2])
    await step('shrink' + i, async (p) => {
      await button('Zoom out')(p);
      await ready(p, 'Second');
    });
  await both(async (p) =>
    assert.equal(await p.getByRole('button', { name: 'Zoom out' }).isDisabled(), true),
  );
  await step('blob', open('blob'));
  for (const s of sessions) assert.deepEqual(s.errors, []);
  await step('broken', async (p) => {
    await p.evaluate(() => window.state('broken'));
    await p.getByRole('alert').waitFor();
  });
  for (const s of sessions) assert.deepEqual(s.errors.splice(0), ['Warning: Indexing all PDF objects']);
  await step('recovered', open('bytes'));
  await state('blocked');
  await both(async (p) =>
    assert.equal(await p.getByRole('alert').innerText(), 'Could not display the PDF.'),
  );
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/pdfsuite.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
