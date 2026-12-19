import vue from '@vitejs/plugin-vue';
export default {
  plugins: [
    vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('neu-') } } }),
    {
      name: 'table-renderer-scope',

      transform(css, id) {
        if (!id.includes('neu-table-basic-renderer.component.scss')) return;
        // Angular scopes both elements. Keep the same specificity over pinned header backgrounds.
        return css.replace(/thead th(\[data-v-[\w-]+\])/g, 'thead$1 th$1');
      },
    },
  ],
  css: {
    postcss: {
      plugins: [
        {
          postcssPlugin: 'renderer-host',
          Rule(rule) {
            // Angular mounts the global viewer sheet with its overlay. In the static
            // bundle, keep the trigger's original specificity and lifetime.
            if (rule.selector === '.neu-iv-trigger') {
              rule.selector = ':where(:root:has(neu-image-viewer-overlay)) .neu-iv-trigger';
              return;
            }
            if (!rule.selector.includes(':host')) return;
            const file = rule.source?.input.file?.split('/').pop()?.split('.')[0];
            if (!file) throw new Error('Missing host style source');
            const host =
              {
                'neu-tree-table-renderer': 'neu-tree-table-private-renderer',
                'tree-table-checkbox': 'neu-tree-table-checkbox',
                'detail-item': 'div[neu-detail-item]',
                'active-editor': 'neu-table-active-editor',
              }[file] ?? (file.startsWith('neu-') ? file : 'neu-' + file);
            rule.selector = rule.selector
              .replace(/:host\(((?:[^()]|\([^()]*\))+)\)/g, host + '$1')
              .replace(/:host(?!-)/g, host);
          },
        },
      ],
    },
  },
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'neural' },
    rollupOptions: {
      external: [
        'pdfjs-dist',
        'read-excel-file/browser',
        '@zxing/library',
        'vue',
        'libphonenumber-js/max',
        'parse5',
      ],
    },
  },
};
