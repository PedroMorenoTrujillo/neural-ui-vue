import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'confirmation/'),
    await mount(b, 'vue', await renderToString(fixture()), 'confirmation/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    const id = 'confirmation-' + name;
    await compare(report.states.some((s) => s.step === id) ? id + '-repeat' : id);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  const click = (s) => (p) => p.locator(s).click();
  const ask = click('#confirm');
  const escape = (p) => p.keyboard.press('Escape');
  await step('ask', ask);
  await accessibility('ask');
  await step('tab', (p) => p.keyboard.press('Tab'));
  await step('accept', click('.neu-confirm-dialog__btn--primary'));
  await state('simple');
  await step('simple-open', ask);
  await step('reject', click('.neu-confirm-dialog__btn--reject'));
  await step('repeat', ask);
  await step('dismiss', escape);
  await step('again', ask);
  await step('outside', (p) => p.mouse.click(10, 10));
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events), [true, false, false, false]),
  );
  await step('custom', click('#dialog'));
  await step('finish', click('#done'));
  await state('locked');
  await step('locked', click('#dialog'));
  await step('ignore', escape);
  await step('complete', click('#done'));
  await state('host');
  await step('with-host', click('#dialog'));
  await step('finish-host', click('#done'));
  await state('removed');
  await step('unmounted', click('#dialog'));
  await step('after', escape);
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/confirmation.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
