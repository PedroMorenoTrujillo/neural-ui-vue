import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { browser } from './browser.mjs';
import { defineNeuPreset, provideNeuralUI, neuPresetCss } from '../dist/neural.js';

test('hydrate a preset once, preserve CSP and restore defaults for accessible modes', async () => {
  const palette = {
    name: 'product',
    light: { '--neu-primary': '#175d95', '--neu-radius': 0 },
    dark: { '--neu-primary': '#86c8ff' },
  };
  const preset = defineNeuPreset(palette);
  const css = neuPresetCss(preset.name, preset);
  const server = createSSRApp({ render: () => h('p', 'Ready') });
  server.use(provideNeuralUI({ theme: { preset } }));
  const html = await renderToString(server);
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
      import {createSSRApp,h} from 'vue';
      import {defineNeuPreset,provideNeuralUI} from './dist/neural.js';
      const app=createSSRApp({render:()=>h('p','Ready')});
      const preset=defineNeuPreset(${JSON.stringify(palette)});
      const root=document.documentElement;
      const style=document.querySelector('[data-neu-preset-style]');
      const content=document.querySelector('#app p');
      app.use(provideNeuralUI());
      window.initial=root.dataset.neuPreset;
      app.use(provideNeuralUI({theme:{preset,nonce:'test-nonce'}}));
      app.use(provideNeuralUI({theme:{preset}}));
      app.mount('#app');
      window.reused=content===document.querySelector('#app p') && (!style||style===document.querySelector('[data-neu-preset-style]'));
      const other=document.implementation.createHTMLDocument();
      app.use(provideNeuralUI({theme:{preset:defineNeuPreset({name:'other',light:{'--neu-radius':2}}),nonce:'test-nonce',document:other}}));
      window.other=other.documentElement.dataset.neuPreset;
    `,
    },
    write: false,
    bundle: true,
    define: {
      'process.env.NODE_ENV': '"production"',
      __VUE_OPTIONS_API__: 'false',
      __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true',
    },
  });
  const b = await browser();
  try {
    for (const ssr of [false, true]) {
      const page = await b.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (['warning', 'error'].includes(m.type())) errors.push(m.text());
      });
      const style = ssr
        ? `<style nonce="test-nonce" data-neu-preset-style="product">${css}</style>`
        : '';
      await page.setContent(`<!doctype html><html ${ssr ? 'data-neu-preset="product"' : ''}><head>
        <meta http-equiv="Content-Security-Policy" content="style-src 'nonce-test-nonce'">
        <style nonce="test-nonce">${readFileSync('dist/neural.css', 'utf8')}</style>${style}</head>
        <body><div id="app">${html}</div></body></html>`);
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
      const state = await page.evaluate(() => {
        const root = document.documentElement,
          styles = document.querySelectorAll('style[data-neu-preset-style]');
        const value = (token) => getComputedStyle(root).getPropertyValue(token).trim();
        const light = value('--neu-primary');
        root.dataset.theme = 'dark';
        const dark = value('--neu-primary'),
          radius = value('--neu-radius');
        root.dataset.neuTheme = 'high-contrast';
        const contrast = value('--neu-primary');
        delete root.dataset.neuTheme;
        return [
          window.initial ?? '',
          window.reused,
          window.other,
          styles.length,
          styles[0].nonce,
          root.dataset.neuPreset,
          light,
          dark,
          contrast,
          radius,
        ];
      });
      assert.deepEqual(state.slice(0, 9), [
        ssr ? 'product' : '',
        true,
        'other',
        1,
        'test-nonce',
        'product',
        '#175d95',
        '#86c8ff',
        '#0046b8',
      ]);
      assert.notEqual(state[9], '0');
      await page.emulateMedia({ forcedColors: 'active' });
      const forced = await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--neu-primary').trim(),
      );
      assert.equal(forced, 'Highlight');
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await b.close();
  }
});
