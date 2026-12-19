import { h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';

export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const u = ref(),
        upload = ({ offset, data, file, last, signal }) =>
          new Promise((resolve, reject) => {
            window.events.push(['chunk', file.name, offset, data.size, last]);
            window.reply = (ok) => (ok ? resolve() : reject(new Error('interrupted')));
            signal.addEventListener('abort', () => {
              window.events.push(['abort', file.name, offset]);
              reject(new Error('abort'));
            });
          });
      return () => [
        h(
          n.NeuUploader,
          {
            ref: u,
            label: 'Document',
            hint: 'Plain text',
            maxFiles: 2,
            maxFileSize: 10,
            accept: '.txt',
            multiple: mode.value !== 'picker',
            dropzone: mode.value !== 'picker',
            disabled: mode.value === 'disabled',
            readonly: mode.value === 'readonly',
            progress: mode.value === 'progress' ? 40 : null,
            chunkSize: 3,
            uploadChunk: mode.value === 'upload' ? upload : undefined,
            onFilesSelected: (v) => events.push(['selected', v.map((x) => x.name)]),
            'onUpdate:value': (v) => events.push(['value', v.map((x) => x.name)]),
            onFileRemoved: (f) => events.push(['removed', f.name]),
            onFilesRejected: (e) => events.push(['rejected', e.map((x) => x.code)]),
            onTouch: () => events.push(['touch']),
            onCleared: () => events.push(['clear']),
            onFileRetry: (x) => events.push(['retry', x.id]),
            onUploaded: (f) => events.push(['uploaded', f.name]),
          },
          { preview: ({ item }) => h('b', item.name) },
        ),
        h('button', { onClick: () => u.value.reset() }, 'Reset'),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
