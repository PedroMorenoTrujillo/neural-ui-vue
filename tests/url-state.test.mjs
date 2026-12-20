import test from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp, h, shallowRef } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createRouter, createMemoryHistory } from 'vue-router';
import { useNeuUrlState } from '@neural-ui/vue';

async function setup(router) {
  let state;
  const errors = [];
  const app = createSSRApp({
    setup() {
      state = useNeuUrlState();
      assert.equal(useNeuUrlState(), state);
      return () => h('p', state.getParam('key').value);
    },
  });
  if (router) app.config.globalProperties.$router = router;
  app.config.errorHandler = (err) => errors.push(err);
  return { html: await renderToString(app), state, errors };
}
function pendingRouter() {
  const calls = [];
  const currentRoute = shallowRef({ path: '/items', hash: '#view', query: { key: 'old', keep: '42' } });
  const write = (kind) => (to) =>
    new Promise((resolve, reject) => {
      calls.push({
        kind,
        to,
        reject,
        finish: () => {
          currentRoute.value = to;
          resolve();
        },
      });
    });
  return { calls, currentRoute, replace: write('replace'), push: write('push') };
}

test('isolate SSR requests, read repeated values and use real Vue Router history', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/items', component: {} }],
  });
  await router.push('/items?key=first&key=second&keep=1#view');
  const [{ state, html }, empty] = await Promise.all([setup(router), setup()]);
  assert.equal(html, '<p>first</p>');
  assert.equal(empty.state.getParam('key').value, null);
  assert.equal(state.getParam('toString').value, null);
  assert.deepEqual(state.params.value.key, ['first', 'second']);
  const navigated = new Promise((resolve) => router.afterEach(resolve));
  state.patchParams({ extra: 'n', keep: null });
  await navigated;
  assert.equal(router.currentRoute.value.fullPath, '/items?key=first&key=second&extra=n#view');
  assert.equal(state.getParam('keep').value, null);
  assert.equal(empty.state.getParam('extra').value, null);
});

test('batch updates, retain push preference, flush on patch and ignore stale completion', async () => {
  const router = pendingRouter(),
    { state } = await setup(router);
  const key = state.getParam('key');
  state.setParam('key', 'one', false);
  state.setParam('other', '2');
  assert.equal(key.value, 'one');
  assert.equal(router.calls.length, 0);
  await Promise.resolve();
  assert.equal(router.calls.length, 1);
  assert.equal(router.calls[0].kind, 'push');
  router.calls[0].finish();
  state.setParam('key', 'two');
  await Promise.resolve();
  assert.equal(key.value, 'two');
  assert.equal(router.calls.length, 2);
  state.setParam('key', 'three');
  state.patchParams({ keep: null });
  assert.equal(router.calls.length, 3);
  assert.deepEqual(router.calls[2].to, {
    path: '/items',
    hash: '#view',
    query: { key: 'three', other: '2' },
  });
  router.calls[1].finish();
  await Promise.resolve();
  assert.equal(key.value, 'three');
  assert.equal(router.calls.length, 3);
  router.calls[2].finish();
  await Promise.resolve();
  assert.equal(key.value, 'three');
  assert.equal(state.getParam('keep').value, null);
});

test('clear all query params, preserve a pending write and roll back rejected navigation', async () => {
  const router = pendingRouter(),
    { state, errors } = await setup(router);
  state.setParam('discard', 'yes');
  state.clearParams();
  state.setParam('new', 'a');
  assert.deepEqual(state.params.value, { new: 'a' });
  await Promise.resolve();
  assert.equal(router.calls.length, 2);
  assert.deepEqual(router.calls[1].to, { path: '/items', hash: '#view', query: { new: 'a' } });
  router.calls[0].finish();
  router.calls[1].finish();
  await Promise.resolve();
  state.patchParams({ new: 'b' });
  assert.equal(state.getParam('new').value, 'b');
  const error = new Error('Navigation rejected');
  router.calls[2].reject(error);
  await Promise.resolve();
  assert.deepEqual(errors, [error]);
  assert.equal(state.getParam('new').value, 'a');
});
