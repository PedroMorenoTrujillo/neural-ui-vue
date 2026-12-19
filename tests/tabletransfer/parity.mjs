import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'tabletransfer/'),
    await mount(b, 'vue', await renderToString(fixture()), 'tabletransfer/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('tabletransfer-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const paste = async (name, text, reason, col = 'name', row = 0) => {
    await step(name, async (p) => {
      const before = await p.evaluate(() => window.events.length);
      const prevented = await p
        .locator('td[data-column-id="' + col + '"]')
        .nth(row)
        .evaluate((el, text) => {
          const clipboardData = new DataTransfer();
          clipboardData.setData('text/plain', text);
          const e = new ClipboardEvent('paste', { clipboardData, cancelable: true, bubbles: true });
          el.dispatchEvent(e);
          return e.defaultPrevented;
        }, text);
      assert.equal(prevented, true);
      await p.waitForFunction((n) => window.events.length > n, before);
      const result = await p.evaluate(() => window.events.at(-1));
      assert.equal(result.ok, !reason);
      if (reason) assert.equal(result.reason, reason);
    });
  };
  await paste('block', 'One\t4\nTwo\t5');
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.at(-1).commits.length), 2));
  await paste('unchanged', 'Árbol\t1');
  await paste('quoted', '"With\ttab"\t2');
  await paste('format', 'Name\tinvalid', 'format');
  await paste('jagged', 'One\t1\nTwo', 'format');
  await paste('too-far', 'One\nTwo', 'range', 'name', 1);
  await paste('readonly', 'x', 'readonly', 'id');
  await paste('validation', 'Bad\t-1', 'validation');
  await step('pending', async (p) => {
    await p
      .locator('td[data-column-id=name]')
      .first()
      .evaluate((el) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', 'defer');
        el.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
        );
      });
    await p.waitForFunction(() => window.releaseValidation);
  });
  await state('refresh');
  await step('stale', (p) =>
    p.evaluate(() => {
      window.releaseValidation([]);
    }),
  );
  await both(async (p) => assert.equal(await p.evaluate(() => window.events.at(-1).reason), 'stale'));
  const output = async (format, scope, remote = false) => {
    const results = [];
    await step((remote ? 'remote-' : '') + format + '-' + scope, async (p) => {
      const result = await p.evaluate(
        ([format, scope]) => window.output(format, scope),
        [format, scope],
      );
      results.push(result);
    });
    assert.deepEqual(results[0], results[1]);
    if (remote && scope !== 'loaded') {
      assert.equal(results[0].kind, 'delegated');
      return;
    }
    assert.equal(results[0].kind, 'generated');
    assert.ok(results[0].bytes.length);
    if (format === 'xlsx') assert.deepEqual(results[0].bytes.slice(0, 2), [80, 75]);
  };
  for (const format of ['csv', 'json', 'xlsx'])
    for (const scope of ['loaded', 'page', 'filtered', 'selected', 'all']) await output(format, scope);
  await state('remote');
  for (const scope of ['loaded', 'all', 'filtered']) await output('csv', scope, true);
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/tabletransfer.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
