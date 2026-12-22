import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { createSSRApp, h, withDirectives } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { browser } from './browser.mjs';
import { vNeuTooltip } from '../dist/neural.js';

test('tooltip renders lazily and keeps the original description during SSR', async () => {
  const app = createSSRApp({
    render() {
      const trigger = h('button', { 'aria-describedby': 'help' }, 'Details');
      const template = () => {
        throw Error('Rendered before opening');
      };
      return withDirectives(trigger, [[vNeuTooltip, { template }]]);
    },
  });
  assert.equal(await renderToString(app), '<button aria-describedby="help">Details</button>');
});

test('rich tooltip follows state, resizes and disposes without moving focus', async () => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
        import {createSSRApp,h,ref,withDirectives,onUnmounted,inject} from 'vue';
        import {vNeuTooltip} from './dist/neural.js';
        const mode=ref('rich'), count=ref(1);
        const Child={setup(){
          const name=inject('project');
          onUnmounted(()=>window.disposed++);
          return ()=>h('strong',name+' '+count.value);
        }};
        const template=()=>[h(Child),h('img',{alt:'',width:count.value===1?12:420,height:24})];
        const app=createSSRApp({render(){
          return withDirectives(h('button',{'aria-describedby':'help'},'Details'), [[vNeuTooltip,
            mode.value==='text'?'<b>literal</b>':{template,disabled:mode.value==='disabled'}]]);
        }});
        app.provide('project','Atlas');
        Object.assign(window,{app,count,mode,disposed:0});
        app.mount('main');`,
    },
    write: false,
    bundle: true,
    define: {
      __VUE_OPTIONS_API__: 'false',
      __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'true',
      'process.env.NODE_ENV': '"development"',
    },
  });
  const b = await browser();
  try {
    const page = await b.newPage({ viewport: { width: 320, height: 480 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (/hydration|Vue warn|ResizeObserver/i.test(m.text())) errors.push(m.text());
    });
    await page.setContent(
      `<style>${readFileSync('dist/neural.css', 'utf8')}</style>
      <p id="help">Description</p><main style="position:absolute;right:2px;top:170px">
      <button aria-describedby="help">Details</button></main>`.replace(/>\s+<button/, '><button'),
    );
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const host = page.locator('button'),
      tip = page.getByRole('tooltip');
    await host.focus();
    await tip.waitFor();
    assert.equal(await tip.innerText(), 'Atlas 1');
    const id = await tip.getAttribute('id');
    assert.equal(await host.getAttribute('aria-describedby'), 'help ' + id);
    await page.evaluate(() => window.count.value++);
    await page.waitForFunction(
      () => document.querySelector('[role=tooltip] strong')?.textContent === 'Atlas 2',
    );
    await page.waitForFunction(
      () => {
        const r = document.querySelector('[role=tooltip] img').getBoundingClientRect();
        return r.width > 100 && r.left >= 0 && r.right <= innerWidth;
      },
      null,
      { timeout: 2500 },
    );
    assert(await host.evaluate((n) => n === document.activeElement));
    await host.press('Escape');
    assert.equal(await tip.count(), 0);
    assert.equal(await host.getAttribute('aria-describedby'), 'help');
    assert.equal(await page.evaluate(() => window.disposed), 1);
    await host.evaluate((n) => n.blur());
    await host.hover();
    await tip.waitFor();
    await tip.hover();
    await page.waitForTimeout(200);
    assert.equal(await tip.count(), 1);
    await host.hover();
    await page.waitForTimeout(200);
    assert.equal(await tip.count(), 1);
    await page.evaluate(() => (window.mode.value = 'text'));
    assert.equal(await tip.innerText(), '<b>literal</b>');
    assert.equal(await tip.locator('b').count(), 0);
    await page.evaluate(() => (window.mode.value = 'disabled'));
    assert.equal(await tip.count(), 0);
    await page.mouse.move(0, 0);
    await page.evaluate(() => (window.mode.value = 'rich'));
    await host.hover();
    await tip.waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await tip.count(), 0);
    await host.focus();
    await tip.waitFor();
    await page.evaluate(() => window.app.unmount());
    assert.equal(await tip.count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
});
