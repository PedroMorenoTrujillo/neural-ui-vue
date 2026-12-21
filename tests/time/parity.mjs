import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'time/'),
    await mount(b, 'vue', await renderToString(fixture()), 'time/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('time-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  // A spanning activity used to receive clicks only in the gap between columns.
  const hit = (p) => p.locator('[data-slot-key="r:b"]').evaluate((slot) => {
    const rect = slot.getBoundingClientRect();
    const button = document.elementFromPoint(rect.x + 20, rect.y + rect.height / 2)?.closest('button');
    return button?.dataset.itemId ?? button?.dataset.slotKey;
  });
  const [angular, vue] = sessions.map((s) => s.page);
  assert.equal(await hit(angular), 'r:b');
  assert.equal(await hit(vue), 'a');
  report.expectedDifferences = {
    occupiedSlot: 'Angular 2.5.4 covers the activity. Vue leaves only the top and bottom strips to the slot.',
  };
  // Align only this stacking rule in the Angular fixture for the pixel comparisons.
  await angular.addStyleTag({ content: '.neu-timeline-grid__item { position: relative; }' });
  assert.equal(await hit(angular), 'a');
  await step('initial');
  await accessibility('initial', [
    { id: 'label-content-name-mismatch', targets: [['.neu-timeline-grid__item']] },
  ]);
  await step('item', async (p) => {
    const rect = await p.locator('[data-slot-key="r:b"]').boundingBox();
    await p.mouse.click(rect.x + 20, rect.y + rect.height / 2);
    assert.equal(await p.locator('[data-item-id="a"]').getAttribute('aria-pressed'), 'true');
  });
  for (const edge of ['top', 'bottom']) {
    await step('edge-' + edge, async (p) => {
      const slot = p.locator('[data-slot-key="r:' + (edge === 'top' ? 'b' : 'c') + '"]');
      const rect = await slot.boundingBox();
      await p.mouse.click(rect.x + 20, edge === 'top' ? rect.y + 8 : rect.y + rect.height - 8);
      assert.equal(await slot.getAttribute('aria-pressed'), 'true');
    });
  }
  await step('slot', (p) => p.locator('[data-slot-key="r:a"]').press('Enter'));
  await both(async (p) => assert.equal(await p.locator('[aria-pressed=true]').count(), 2));
  for (const m of ['', 'right', 'alternate']) {
    if (m) await state(m);
    await step(m + 'threshold', (p) => p.locator('#box').evaluate((e) => (e.scrollTop = 20)));
    await step(m + 'show', (p) => p.locator('#box').evaluate((e) => (e.scrollTop = 100)));
    await step(m + 'top', (p) => p.locator('button.neu-scroll-top').press('Enter'));
    await both(async (p) => assert.equal(await p.locator('#box').evaluate((e) => e.scrollTop), 0));
  }
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/time.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
