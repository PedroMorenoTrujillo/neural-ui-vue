import { comparator } from './compare.mjs';
import { browser, mount } from './browser.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = await renderToString(fixture());
assert.match(html, /role="combobox"/);
assert.match(html, /data-row-token="number:3"/);
const b = await browser();
try {
  const sessions = [await mount(b, 'angular'), await mount(b, 'vue', html)];
  const { pages, report, failures, compare, accessibility, both } = await comparator(sessions);
  await compare('initial');
  await accessibility('initial');
  await both((p) => p.locator('[role=combobox]').focus());
  for (const [key, step] of [
    ['ArrowDown', 'open'],
    ['ArrowDown', 'skip'],
    ['Enter', 'toggle'],
    ['Escape', 'close'],
  ]) {
    await both((p) => p.keyboard.press(key));
    await compare(step);
    if (step === 'toggle') await accessibility('toggle');
  }
  for (const p of pages) {
    assert.equal(await p.evaluate(() => new FormData(document.forms[0]).get('city')), '[1,3]');
    assert.equal(await p.evaluate(() => document.activeElement.role), 'combobox');
  }
  await both((p) => p.keyboard.press('Enter'));
  await both((p) => p.getByText('Reset', { exact: true }).evaluate((el) => el.click()));
  await compare('reset');
  await both((p) => p.evaluate(() => window.edit()));
  const cell = (p) => p.locator('tbody td').first();
  const input = (p) => cell(p).locator('input');
  async function startEdit() {
    await both(async (p) => {
      await cell(p).click();
      await input(p).waitFor({ timeout: 2000 });
    });
  }
  async function finishEdit(action, expected, step) {
    await both(async (p) => {
      await action(p);
      await input(p).waitFor({ state: 'detached', timeout: 2000 });
      assert.equal(await cell(p).innerText(), expected);
      assert.ok(await cell(p).evaluate((el) => document.activeElement === el));
    });
    await compare(step);
  }
  await startEdit();
  await compare('edit-open');
  await both((p) => input(p).fill('Lugo'));
  await compare('edit-draft');
  await accessibility('edit-draft');
  await finishEdit((p) => input(p).press('Enter'), 'Lugo', 'edit-commit');
  await startEdit();
  await compare('edit-reopen');
  await both((p) => input(p).fill('Vigo'));
  await finishEdit((p) => input(p).press('Escape'), 'Lugo', 'edit-escape');
  await startEdit();
  await both(async (p) => {
    await input(p).fill('');
    await input(p).press('Enter');
    await cell(p).getByRole('alert').waitFor({ timeout: 2000 });
  });
  await compare('edit-error');
  await both((p) => input(p).fill('Madrid'));
  await finishEdit((p) => cell(p).getByText('Save').click(), 'Madrid', 'edit-save');
  await startEdit();
  await both((p) => input(p).fill('Vigo'));
  await finishEdit((p) => cell(p).getByText('Cancel').click(), 'Madrid', 'edit-cancel');
  await both(async (p) => {
    await p.evaluate(() => window.edit(true, 'f2'));
    await cell(p).press('F2');
    await input(p).waitFor({ timeout: 2000 });
  });
  await compare('edit-f2');
  await both(async (p) => {
    await input(p).fill('Toledo');
    await input(p).press('Enter');
    await cell(p).getByRole('status').waitFor({ timeout: 2000 });
  });
  await compare('edit-pending');
  await finishEdit((p) => p.evaluate(() => window.completeValidation()), 'Toledo', 'edit-validated');
  await both(async (p) => {
    await cell(p).press('F2');
    await input(p).fill('Madrid');
  });
  await finishEdit((p) => p.locator('th button').focus(), 'Madrid', 'edit-blur');
  for (const p of pages) {
    const events = await p.evaluate(() =>
      window.events
        .filter((e) => e.source || e.reason || e.changes)
        .map((e) => e.source ?? e.reason ?? e.changes[0].value),
    );
    assert.deepEqual(events, [
      'pointer',
      'Lugo',
      'commit',
      'pointer',
      'escape',
      'cancel',
      'pointer',
      'Madrid',
      'commit',
      'pointer',
      'consumer',
      'cancel',
      'keyboard',
      'Toledo',
      'commit',
      'keyboard',
      'Madrid',
      'commit',
    ]);
  }
  await both((p) => p.evaluate(() => window.edit(false)));
  await both((p) => p.locator('tbody tr').first().click({ timeout: 2000 }));
  await compare('row');
  for (const step of ['asc', 'desc', 'clear']) {
    await both((p) => p.locator('th button').click());
    await compare(step);
  }
  await both((p) => p.evaluate(() => window.search('gran')));
  await compare('filter');
  await both((p) => p.evaluate(() => window.search('absent')));
  await compare('empty');
  for (const [index, p] of pages.entries()) {
    assert.deepEqual(sessions[index].errors, []);
    const samples = await p.evaluate(async () => {
      const results = [];
      for (let i = 0; i < 12; i++) {
        const start = performance.now();
        window.search(i % 2 ? 'gran' : '');
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const count = document.querySelectorAll('tbody tr[data-row-key]').length;
        if (count !== (i % 2 ? 1 : 3)) throw Error('Filter not applied');
        results.push(performance.now() - start);
      }
      return results.sort((a, b) => a - b);
    });
    report.timing[index ? 'vue' : 'angular'] = {
      medianTwoFramesMs: (samples[5] + samples[6]) / 2,
      maxMs: samples.at(-1),
    };
  }
  await both((p) => p.evaluate(() => window.remote()));
  await compare('remote');
  await both((p) => p.locator('th button').click());
  await compare('remote-sort');
  await both((p) => p.evaluate(() => window.page(2)));
  await compare('remote-page');
  for (const p of pages) {
    const requests = await p.evaluate(() => window.events.filter((e) => e.requestId));
    assert.deepEqual(
      requests.map((r) => [r.requestId, r.reason, r.query.page, r.query.sort[0]?.direction]),
      [
        [1, 'initial', 0, undefined],
        [2, 'query', 0, 'asc'],
        [3, 'query', 2, 'asc'],
      ],
    );
    assert.equal(requests[2].queryRevision, requests[0].queryRevision + 2);
  }
  writeFileSync('.parity/report.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures, JSON.stringify(report.accessibility), report.timing);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
