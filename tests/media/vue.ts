import { withDirectives, h, createSSRApp, ref, shallowRef } from 'vue';
import * as n from '../../dist/neural.js';
import { data } from './cases.ts';
export function fixture() {
  return createSSRApp({
    setup() {
      const events: unknown[] = [];
      if (typeof window !== 'undefined') Object.assign(window, { events });
      const mode = ref('');
      if (typeof window !== 'undefined') Object.assign(window, { state: (s) => (mode.value = s) });
      const log = (e) => events.push(e);
      return () => [
        withDirectives(h('span', 'Open image viewer'), [
          [
            n.vNeuImageViewer,
            {
              items: data,
              index: 1,
              opened: () => events.push('open'),
              closed: () => events.push('close'),
            },
          ],
        ]),
        h(
          n.NeuGallery,
          {
            items: mode.value === 'empty' ? [] : mode.value === 'single' ? data.slice(0, 1) : data,
            activeIndex: mode.value === 'controlled' ? 1 : null,
            previewEnabled: mode.value !== 'static',
            showCounter: true,
            maxZoom: 1.5,
            objectFit: mode.value === 'static' ? 'cover' : 'contain',
            thumbnailPosition: mode.value === 'static' ? 'start' : 'bottom',
            circular: mode.value === 'wrap',
            onActiveIndexChange: log,
            onPreviewChange: log,
            onZoomChange: log,
            onRotationChange: log,
            onFlipChange: log,
            onImageError: (e) => log(e.index),
          },
          mode.value === 'slots'
            ? {
                item: ({ $implicit: t, index, active }) => h('strong', [t.alt, index, active].join(' ')),
                caption: ({ $implicit: t, index }) => h('i', index + ' ' + t.alt),
              }
            : {},
        ),
      ];
    },
  });
}
if (typeof window !== 'undefined') fixture().mount('main');
