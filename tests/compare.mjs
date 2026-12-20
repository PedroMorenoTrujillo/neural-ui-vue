import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import { writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import assert from 'node:assert/strict';

export async function comparator(sessions, { dropzone: fixtureDropzone } = {}) {
  const pages = sessions.map((s) => s.page);
  const failures = [];
  const report = { states: [], accessibility: {}, timing: {} };
  for (const page of pages) await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  async function accessibility(step, expected = []) {
    const results = [];
    for (const page of pages)
      results.push(
        await page.evaluate(async () => {
          const result = await window.axe.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
          });
          return result.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) }));
        }),
      );
    report.accessibility[step] = results;
    assert.deepEqual(results[0], expected);
    if (fixtureDropzone) {
      // Only these fixtures have a known Angular 2.5.4 label mismatch.
      assert.deepEqual(expected, [
        { id: 'label-content-name-mismatch', targets: [['.neu-uploader__dropzone']] },
      ]);
      assert.deepEqual(results[1], []);
    } else {
      assert.deepEqual(results[1], expected);
    }
  }
  async function compare(step, { dropzone = fixtureDropzone, groupNames } = {}) {
    const dom = [],
      png = [];
    for (const [i, page] of pages.entries()) {
      await page.bringToFront();
      await page.evaluate(async () => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => {})),
        ),
      );
      // Wait until compositing has settled after the final transition frame.
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
      const name = '.parity/' + step + (i ? '-vue' : '-angular');
      const state = await page.evaluate(() => {
        function snapshot(el) {
          if (el.nodeType === 3) return el.textContent;
          if (el.nodeType !== 1) return null;
          const attrs = {};
          for (const a of [...el.attributes].sort((a, b) => a.name.localeCompare(b.name))) {
            if (/^(_ng(content|host)-|data-v-[a-f0-9]+$)/.test(a.name)) continue;
            attrs[a.name] =
              a.name === 'class'
                ? [...el.classList].sort()
                : a.name === 'style'
                  ? Object.fromEntries(
                      [...el.style].sort().map((k) => [k, el.style.getPropertyValue(k)]),
                    )
                  : a.value;
          }
          return [
            el.localName,
            attrs,
            ...[...el.childNodes].map(snapshot).filter((c) => c !== null && c !== ''),
          ];
        }
        return {
          components: [...document.querySelectorAll('main > *,.cdk-overlay-container:not(:empty),body > .cdk-drag-preview')].map(
            snapshot,
          ),
          fields: [...document.querySelectorAll('main input, main textarea')].map((e) => [
            e.value,
            e.checked,
            e.indeterminate,
          ]),
          editorValue: document.querySelector('td input')?.value ?? null,
          focusedRow: document.activeElement.closest('tr')?.dataset.rowToken ?? null,
          form: document.forms[0] ? [...new FormData(document.forms[0])] : [],
          events: window.events,
          focus: [
            document.activeElement.tagName,
            document.activeElement.id,
            [...document.activeElement.classList].sort(),
          ],
        };
      });
      writeFileSync(name + '.json', JSON.stringify(state, null, 2));
      dom.push(state);
      png.push(PNG.sync.read(await page.screenshot({ path: name + '.png', animations: 'disabled' })));
    }
    const pixels = pixelmatch(png[0].data, png[1].data, null, png[0].width, png[0].height, {
      threshold: 0,
      includeAA: true,
    });
    // Preserve the raw snapshots and assert each expected accessible name change.
    const expected = dropzone || groupNames ? structuredClone(dom[0]) : dom[0];
    if (groupNames) {
      const differences = [];
      function visitGroup(node) {
        if (!Array.isArray(node)) return;
        const [tag, attrs, ...children] = node;
        if (tag === 'button' && attrs.class?.includes('neu-table2__disclosure')) {
          const name = groupNames[differences.length];
          assert.ok(name);
          assert.equal(attrs['aria-label'], name);
          differences.push({ attribute: 'aria-label', angular: name, vue: null, accessibleName: name });
          delete attrs['aria-label'];
        }
        children.forEach(visitGroup);
      }
      expected.components.forEach(visitGroup);
      assert.equal(differences.length, groupNames.length);
      for (const name of groupNames) {
        for (const page of pages) assert.equal(await page.getByRole('button', { name, exact: true }).count(), 1);
      }
      (report.expectedDifferences ??= {})[step] = differences;
    }
    if (dropzone) {
      const differences = [];
      function visit(node) {
        if (!Array.isArray(node)) return;
        const [tag, attrs, ...children] = node;
        if (tag === 'div' && attrs.class?.includes('neu-uploader__dropzone')) {
          assert.equal(attrs['aria-label'], dropzone.context);
          const name = step === 'uploads-over'
            ? dropzone.context + ' ' + dropzone.instruction
            : dropzone.instruction + ' ' + dropzone.context;
          differences.push({ attribute: 'aria-label', angular: dropzone.context, vue: name });
          attrs['aria-label'] = name;
        }
        children.forEach(visit);
      }
      expected.components.forEach(visit);
      if (!fixtureDropzone || step.endsWith('-initial')) assert.equal(differences.length, 1);
      if (differences.length) (report.expectedDifferences ??= {})[step] = differences;
    }
    const diff = Object.keys(expected).filter((k) => !isDeepStrictEqual(expected[k], dom[1][k]));
    if (pixels) {
      // Identify the affected fixture elements without logging their content.
      const bounds = [png[0].width, png[0].height, 0, 0];
      const width = png[0].width;
      for (let i = 0; i < png[0].data.length; i += 4) {
        if (png[0].data.readUInt32LE(i) === png[1].data.readUInt32LE(i)) continue;
        const x = (i / 4) % width;
        const y = Math.floor(i / 4 / width);
        bounds[0] = Math.min(bounds[0], x);
        bounds[1] = Math.min(bounds[1], y);
        bounds[2] = Math.max(bounds[2], x);
        bounds[3] = Math.max(bounds[3], y);
      }
      console.log(step, 'pixel bounds', bounds);
      for (const page of pages) {
        await page.bringToFront();
        console.log(await page.evaluate(([x1, y1, x2, y2]) => {
          const el = document.elementFromPoint((x1 + x2) / 2, (y1 + y2) / 2);
          const active = document.activeElement;
          const style = getComputedStyle(active);
          const target = el && getComputedStyle(el);
          return {
            element: el?.localName, classes: el?.classList.value,
            font: target?.font, color: target?.color, background: target?.backgroundColor,
            bounds: el?.getBoundingClientRect().toJSON(), active: active.localName,
            focusVisible: active.matches(':focus-visible'), outline: style.outline,
            shadow: style.boxShadow, hovered: active.matches(':hover'),
            scroll: [scrollX, scrollY],
          };
        }, bounds));
      }
    }
    report.states.push({ step, diff, pixels });
    if (diff.length || pixels) failures.push({ step, diff, pixels });
  }
  const both = async (action) => {
    for (const p of pages) await action(p);
  };
  return { pages, report, failures, compare, accessibility, both };
}
