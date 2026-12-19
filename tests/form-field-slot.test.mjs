import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { NeuFormField, NeuTextarea } from '../dist/neural.js';

test('FormField associates the slotted control with its generated label before hydration', async () => {
  const app = createSSRApp({
    render: () => h(NeuFormField, { label: 'Reference', hint: 'Invoice', forId: 'ref' }, {
      default: field => h(NeuTextarea, {
        inputId: 'ref',
        ariaLabelledBy: field.labelId,
        ariaDescribedBy: field.mergeDescribedBy(),
      }),
    }),
  });
  const html = await renderToString(app);
  const label = html.match(/<label[^>]* id="([^"]+)"/)?.[1];
  assert.ok(label);
  assert.ok(html.includes('aria-labelledby="' + label + '"'), 'missing associated label in SSR');
  assert.ok(html.includes('aria-describedby="' + label.replace(/-label$/, '-hint') + '"'));
});
