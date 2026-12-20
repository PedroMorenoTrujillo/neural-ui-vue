import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { browser } from './browser.mjs';

test('URL writes share history across components and modal focus restores the trigger', async () => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
      import {createApp,h,ref} from 'vue'
      import {NeuDialog,provideNeuOverlayDismissGuard,useNeuUrlState} from '@neural-ui/vue'
      const child = {setup(){
        const key=useNeuUrlState().getParam('key')
        return ()=>h('output',key.value??'empty')
      }}
      const showing = ref(false)
      const app = createApp({setup(){
        window.state=useNeuUrlState()
        window.attempts=[]
        provideNeuOverlayDismissGuard(({source,reason})=>{
          window.attempts.push([source,reason])
          return window.attempts.length>1
        })
        return ()=>h('main',[
          h(child),
          h('button',{id:'trigger',onClick:()=>showing.value=true},'open'),
          h(NeuDialog,{title:'Example',open:showing.value,onCloseRequested:()=>showing.value=false},
            ()=>h('button',{id:'initial'},'initial'))
        ])
      }})
      app.mount('#app')
      window.dispose=()=>app.unmount()
    `,
    },
    bundle: true,
    write: false,
    define: {
      'process.env.NODE_ENV': '"production"',
      __VUE_OPTIONS_API__: 'false',
      __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
    },
  });
  const b = await browser();
  try {
    const page = await b.newPage();
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('http://localhost/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="app"></div>' }),
    );
    await page.goto('http://localhost/items?key=first&key=second&keep=1#view');
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const output = page.locator('output');
    assert.equal(await output.innerText(), 'first');
    const history = await page.evaluate(() => window.history.length);
    await page.evaluate(() => {
      window.state.setParam('key', 'third', false);
      window.state.setParam('another', 'a');
    });
    assert.equal(await output.innerText(), 'third');
    assert.equal(await page.evaluate(() => window.history.length), history + 1);
    assert.equal(page.url(), 'http://localhost/items?key=third&keep=1&another=a#view');
    await page.goBack();
    await page.waitForFunction(() => document.querySelector('output').textContent === 'first');
    await page.goForward();
    await page.waitForFunction(() => document.querySelector('output').textContent === 'third');
    await page.evaluate(() => window.state.clearParams());
    assert.equal(page.url(), 'http://localhost/items#view');
    assert.equal(await output.innerText(), 'empty');
    await page.click('#trigger');
    await page.locator('[role=dialog] :focus').waitFor();
    await page.keyboard.press('Escape');
    assert.deepEqual(await page.evaluate(() => window.attempts), [['dialog', 'escape']]);
    await page.locator('[role=dialog] :focus').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#trigger:focus').waitFor();
    await page.locator('[role=dialog]').waitFor({ state: 'hidden' });
    await page.evaluate(() => {
      window.dispose();
      window.history.replaceState(null, '', '?key=leak');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    assert.equal(await page.evaluate(() => window.state.getParam('key').value), null);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
});
