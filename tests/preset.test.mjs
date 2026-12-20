import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSSRApp, defineComponent, h, inject } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { neuPresetCss as angularCss } from '@neural-ui/core/foundation';
import {
  defineNeuPreset,
  neuPresetCss,
  provideNeuralUI,
  provideNeuOverlayDismissGuard,
  NEURAL_LOCALE,
  NEURAL_NOW,
  NEURAL_TIME_ZONE,
  NEU_OVERLAY_DISMISS_GUARD,
} from '../dist/neural.js';

test('preset CSS matches Core 2.5.4 for all public tokens and independent modes', () => {
  const tokens = JSON.parse(readFileSync('src/token-manifest.json'))
    .tokens.filter((t) => t.public)
    .map((t) => t.token);
  const names = readFileSync('src/foundation/neu-token-name.generated.ts', 'utf8');
  assert.deepEqual(
    [...names.matchAll(/'(--neu-[^']+)'/g)].map((m) => m[1]),
    tokens,
  );
  const light = Object.freeze(Object.fromEntries(tokens.map((t, i) => [t, i])));
  for (const preset of [
    {},
    { light: {} },
    { light },
    { dark: light },
    { light, dark: { '--neu-text': '#fff' } },
    { light: { '--neu-text': 'var(--app-text)', '--neu-radius': 'calc(1rem / 2)' } },
  ]) {
    assert.equal(neuPresetCss('brand_1', preset), angularCss('brand_1', preset));
  }
  assert.equal(neuPresetCss('brand', {}), '');
  assert.deepEqual(Object.keys(defineNeuPreset({ name: 'brand', light })), ['name', 'light']);
});

test('rejects invalid names and declarations before touching a document', () => {
  for (const name of ['', '1name', 'a"', 'bad name'])
    assert.throws(() => defineNeuPreset({ name }));
  for (const value of [
    Infinity,
    NaN,
    null,
    true,
    'red;color:blue',
    'red ! important',
    '</style>',
    'red/*',
    '{}',
  ]) {
    assert.throws(() => defineNeuPreset({ name: 'brand', light: { '--neu-text': value } }));
  }
  assert.throws(() => neuPresetCss('brand', { dark: { '--app-text': 'red' } }));
});

test('SSR keeps providers and overlay guards scoped and works without a browser', async () => {
  const Child = defineComponent({
    setup() {
      const guard = inject(NEU_OVERLAY_DISMISS_GUARD);
      const text = [
        inject(NEURAL_LOCALE),
        inject(NEURAL_TIME_ZONE),
        inject(NEURAL_NOW)().getTime(),
        guard({ source: 'dialog', reason: 'escape', originalEvent: null }),
      ].join('/');
      return () => h('p', text);
    },
  });
  async function render(locale, timeZone, time) {
    const app = createSSRApp({
      setup() {
        provideNeuOverlayDismissGuard(() => locale === 'en');
        return () => h(Child);
      },
    });
    const preset = defineNeuPreset({ name: locale, light: { '--neu-primary': '#345' } });
    app.use(provideNeuralUI({ locale, timeZone, now: () => new Date(time), theme: { preset } }));
    return renderToString(app);
  }
  assert.deepEqual(await Promise.all([render('es', 'Europe/Madrid', 1), render('en', 'UTC', 2)]), [
    '<p>es/Europe/Madrid/1/false</p>',
    '<p>en/UTC/2/true</p>',
  ]);
});
