import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp, defineComponent, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { useNeuToast, useNeuNotifications } from '../dist/neural.js';

for (const [name, useService, add, list] of [
  ['toast', useNeuToast, (service, message) => service.show({ message, duration: 0 }), 'toasts'],
  [
    'notifications',
    useNeuNotifications,
    (service, message) => service.push({ message, duration: 0 }),
    'notifications',
  ],
]) {
  test(name + ' containers inherit only their nearest provider', async () => {
    const Feed = defineComponent({
      setup() {
        const service = useService();
        return () => h('output', service[list].value.map((item) => item.message).join(','));
      },
    });
    const Region = defineComponent({
      props: { message: String },
      setup(props) {
        const local = useService({ scope: 'local' });
        add(local, props.message);
        return () => h(Feed);
      },
    });
    const app = createSSRApp({
      setup() {
        add(useService(), 'global');
        return () =>
          h('main', [h(Region, { message: 'one' }), h(Region, { message: 'two' }), h(Feed)]);
      },
    });
    assert.equal(
      await renderToString(app),
      '<main><output>one</output><output>two</output><output>global</output></main>',
    );
  });
}
