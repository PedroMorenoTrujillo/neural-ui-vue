import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'documents/'),
    await mount(b, 'vue', await renderToString(fixture()), 'documents/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('documents-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('initial');
  const name = (p) => p.locator('input');
  await step('name', (p) => name(p).fill('  West  '));
  await step('save', (p) => name(p).press('Enter'));
  await step('duplicate', (p) => name(p).fill('WEST'));
  await both(async (p) => assert.equal(await p.locator('.row button').isDisabled(), true));
  await step('applyView', (p) => p.locator('.view button').first().click());
  await step('share', (p) => p.locator('.view button').nth(1).click());
  await step('remove', (p) => p.locator('.view button').last().click());
  await step('saveButton', (p) => p.locator('.row button').click());
  await step('enter', (p) => p.locator('.keys button').first().click());
  await step('nested', (p) => p.locator('.keys button').first().click());
  await step('bad', (p) => p.locator('textarea').fill('{'));
  await step('discard', (p) => p.locator('.actions button').nth(1).click());
  await step('up', (p) => p.locator('.path button').click());
  await step('edit', (p) => p.locator('textarea').fill('{"n":6}'));
  await step('format', (p) => p.locator('.actions button').first().click());
  await step('commit', (p) => p.locator('.actions button').last().click());
  await both(async (p) =>
    assert.equal(JSON.parse(await p.locator('textarea').inputValue())['a/b~'].n, 6),
  );
  await step('invalid', (p) => p.locator('textarea').fill('{}'));
  await step('throw', (p) => p.locator('textarea').fill('null'));
  await step('reset', (p) => p.locator('.actions button').nth(1).click());
  await state('off');
  await step('locale', (p) =>
    p.evaluate(() => {
      document.documentElement.lang = 'en';
    }),
  );
  await step('copy', async (p) => {
    await p.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: async (text) => window.events.push(['copy', text]) },
        configurable: true,
      }),
    );
    await p.locator('.neu-code-block__copy').click();
  });
  await both(async (p) =>
    assert.equal(await p.locator('[role=status].neu-code-block__status').innerText(), 'Copied'),
  );
  await step('expired', (p) =>
    p
      .locator('.neu-code-block__status')
      .filter({ hasText: 'Copied' })
      .waitFor({ state: 'hidden', timeout: 4000 }),
  );
  await step('fallback', async (p) => {
    await p.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { value: null });
      document.execCommand = () => {
        window.events.push(document.activeElement.value);
        return true;
      };
    });
    await p.locator('.neu-code-block__copy').click();
  });
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/documents.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
