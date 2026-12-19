import { build } from 'esbuild';
import { resolve } from 'node:path';
import { compile } from 'sass';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';

export async function browser() {
  mkdirSync('.parity', { recursive: true });
  if (existsSync('.parity/browsers')) process.env.PLAYWRIGHT_BROWSERS_PATH = resolve('.parity/browsers');
  const { chromium } = await import('playwright');
  return chromium.launch({
    channel: 'chromium',
    args: [
      '--disable-gpu',
      // Use grayscale glyphs on both sides, including when Chromium promotes
      // the active input to a composited layer. Keep comparing every pixel.
      '--disable-lcd-text',
      '--disable-partial-raster',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
    ],
  });
}
export async function mount(browser, framework, html = '', suite = '', dataset = {}) {
  const page = await browser.newPage({ viewport: { width: 720, height: 540 } });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.text().slice(0, 250));
  });
  if (suite === 'pdfsuite/') {
    // Local, intercepted origin for PDF.js module workers. No external requests.
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url === 'http://localhost/')
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
      if (url === 'http://localhost/worker.mjs')
        return route.fulfill({
          contentType: 'text/javascript',
          path: 'node_modules/pdfjs-dist/build/pdf.worker.mjs',
        });
      return route.abort();
    });
    await page.goto('http://localhost/');
  }
  const js =
    framework === 'angular'
      ? (
          await build({
            entryPoints: ['tests/' + suite + 'angular.ts'],
            plugins: suite.startsWith('table')
              ? [(await import('../tools/linker/index.mjs')).angularLinker]
              : [],
            bundle: true,
            write: false,
            define: { ngDevMode: 'false' },
          })
        ).outputFiles[0].text
      : (
          await build({
            entryPoints: ['tests/' + suite + 'vue.ts'],
            bundle: true,
            write: false,
            define: {
              'process.env.NODE_ENV': '"production"',
              __VUE_OPTIONS_API__: 'false',
              __VUE_PROD_DEVTOOLS__: 'false',
              __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true',
            },
          })
        ).outputFiles[0].text;
  const css =
    framework === 'vue' ? readFileSync('dist/neural.css', 'utf8') : compile('src/styles.scss').css;
  await page.setContent(
    `<!doctype html><html lang="es"><head><title>Paridad</title><style>main > button { border-radius:0; border:1px solid black; } ${css}</style></head><body><main>${html}</main></body></html>`,
  );
  if (Object.keys(dataset).length)
    await page.evaluate((data) => Object.assign(document.querySelector('main').dataset, data), dataset);
  if (html) await page.evaluate(() => (window.before = [...document.querySelectorAll('main *')]));
  // Capture identity synchronously after mount, before a virtual viewport measures and trims its SSR window.
  await page.addScriptTag({
    content: html ? js + '\n;window.retained = window.before.every(el=>el.isConnected)' : js,
  });
  if (html && !(await page.evaluate(() => window.retained)))
    throw Error(
      'Hydration replaced DOM ' +
        JSON.stringify(
          await page.evaluate(() =>
            window.before
              .filter((e) => !e.isConnected)
              .map((e) => e.outerHTML.slice(0, 100))
              .slice(0, 5),
          ),
        ) +
        errors.join(','),
    );
  await page.locator('main > *').first().waitFor({ state: 'attached', timeout: 3000 });
  await page.evaluate(() => document.fonts.ready);
  return { page, errors };
}
