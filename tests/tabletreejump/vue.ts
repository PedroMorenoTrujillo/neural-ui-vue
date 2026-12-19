import { createApp, createSSRApp, h } from 'vue';
import { NeuTreeTable } from '../../dist/neural.js';
import { options } from './data.ts';
export function fixture() {
  return createSSRApp({ render: () => h(NeuTreeTable, options) });
}
if (typeof window !== 'undefined') {
  const root = document.querySelector('main')!;
  const app = root.childElementCount ? fixture() : createApp({ render: () => h(NeuTreeTable, options) });
  app.mount(root);
}
