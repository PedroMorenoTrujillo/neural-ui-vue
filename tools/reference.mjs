import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import assert from 'node:assert/strict';

const sha = '5488005730c9b9d8d7e54ebfab217f5d7e9ebb1f';
const git = (...args) =>
  execFileSync('git', ['-C', process.argv[2] ?? '../neural-ui-workspace', ...args], {
    encoding: 'utf8',
    maxBuffer: 4000000,
  });
const source = (path) => git('show', sha + ':projects/ui-core/' + path);
const verify = process.argv.includes('--check');
const checked = new Set();
const write = (file, content) => {
  if (verify) {
    assert.ok(readFileSync(file).equals(Buffer.from(content)), file);
    checked.add(file);
    return;
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};
assert.equal(git('rev-parse', 'v2.5.4^{commit}').trim(), sha);
const contract = JSON.parse(source('public-contract.v2.json'));
const npm = 'node_modules/@neural-ui/core/';
const pkg = JSON.parse(readFileSync(npm + 'package.json'));
assert.equal(pkg.version, '2.5.4');
const components = contract.items.filter((c) => c.kind === 'component' && c.status === 'SUPPORTED');
const catalog = components.map(({ entrypoint, name }) => {
  const dts = (path) => readFileSync(npm + pkg.exports[path].types, 'utf8');
  let definition = dts(entrypoint);
  if (name === 'NeuTieredMenuComponent') {
    assert.ok(
      definition.includes('import { NeuTieredMenuComponent } from "@neural-ui/core/menu-tiered"'),
    );
    definition = dts('./menu-tiered');
  }
  assert.ok(definition.includes('ɵɵComponentDeclaration<' + name), name);
  return { entrypoint, name };
});
assert.equal(new Set(catalog.map((c) => c.name)).size, catalog.length);
write(
  'reference/catalog.json',
  JSON.stringify(
    {
      repository: 'PedroMorenoTrujillo/neural-ui-workspace',
      sha,
      version: pkg.version,
      summary: contract.summary,
      directives: contract.items
        .filter((i) => i.kind === 'directive' && i.status === 'SUPPORTED')
        .map(({ entrypoint, name }) => ({ entrypoint, name })),
      catalog,
      bindings: contract.bindings.filter((b) =>
        ['NeuTableComponent', 'NeuSelectComponent'].includes(b.declaration),
      ),
    },
    null,
    2,
  ) + '\n',
);
const paths = git('ls-tree', '-r', '--name-only', sha + ':projects/ui-core')
  .trim()
  .split('\n');
const styles = paths.filter(
  (x) => x.endsWith('.scss') && /^(styles[./]|select\/|tree-table\/|table\/)/.test(x),
);
const families = [
  'popover',
  'context-menu',
  'gallery',
  'image-viewer',
  'tree',
  'kanban',
  'autocomplete',
  'color-picker',
  'cascade-select',
  'tree-select',
  'rich-text-editor',
  'dashboard-grid',
  'uploader',
  'inline-editor',
  'date-input',
  'calendar',
  'nav',
  'mega-menu',
  'listbox',
  'input-tags',
  'pick-list',
  'split-button',
  'confirm-popup',
  'confirm-dialog',
  'modal',
  'command-palette',
  'bottom-sheet',
  'sidebar',
  'toolbar',
  'menu',
  'notification-center',
  'speed-dial',
  'breadcrumb',
  'dock',
  'accordion',
  'stepper',
  'tooltip',
  'data-view',
  'toast',
  'slider',
  'mention',
  'phone-input',
  'number-input',
  'pagination',
  'code-block',
  'virtual-list',
  'carousel',
  'toggle-button-group',
  'terminal',
  'splitter',
  'timeline',
  'timeline-grid',
  'scroll-top',
  'password',
  'rating',
  'input-otp',
  'input-mask',
  'knob',
  'panel',
  'tabs',
  'filter-bar',
  'compare',
  'alert',
  'stats-card',
  'empty-state',
  'block-ui',
  'form-field',
  'checkbox',
  'switch',
  'radio',
  'textarea',
  'button',
  'input',
  'button-group',
  'avatar',
  'avatar-group',
  'badge',
  'card',
  'chip',
  'progress-bar',
  'tag',
  'meter-group',
  'skeleton',
  'spinner',
];
for (const name of families) styles.push(name + '/neu-' + name + '.component.scss');
function inlineStyles(name, directory = name) {
  return Array.from(
    source(directory + '/neu-' + name + '.component.ts').matchAll(/styles:\s*\[?\s*\x60([^\x60]*)\x60/g),
    (m) => m[1],
  );
}
write(
  'src/date-time-range-input/neu-date-time-range-input.css',
  inlineStyles('date-time-range-input', 'date-input')[0],
);
write('src/divider/divider.css', inlineStyles('divider')[0]);
const [item, list] = inlineStyles('detail-list');
write('src/detail-list/detail-item.css', item);
write('src/detail-list/detail-list.css', list);
write(
  'src/meter-group/types.ts',
  source('meter-group/neu-meter-group.component.ts').match(/export interface NeuMeterItem[^}]+}/)[0] +
    '\n',
);

const editor = source('table/internal/features/editing/neu-table-active-editor.component.ts');
write(
  'src/table/internal/editing/active-editor.css',
  editor.split('styles: ' + String.fromCharCode(96))[1].split(String.fromCharCode(96))[0],
);
for (const file of [...styles, 'token-manifest.json']) write('src/' + file, source(file));
console.log(catalog.length, 'public components,', styles.length, 'original stylesheets');

const outlet = source('icon-outlet-internal/neu-icon-outlet.component.ts');
write(
  'src/internal/icon-outlet.css',
  outlet.split('styles: [' + String.fromCharCode(96))[1].split(String.fromCharCode(96))[0],
);
write('src/internal/neu-icon-fallbacks.ts', source('icon-outlet-internal/neu-icon-fallbacks.ts'));
for (const name of ['button', 'input']) {
  const types = source(name + '/neu-' + name + '.component.ts')
    .split('\n')
    .filter((l) => l.startsWith('export type Neu'));
  write('src/' + name + '/types.ts', types.join('\n') + '\n');
}

for (const name of ['qr-code', 'watermark']) {
  write('src/' + name + '/' + name + '.css', inlineStyles(name)[0]);
}
const summary = source('form-field/neu-form-error-summary.component.ts');
write(
  'src/form-field/form-error-summary.css',
  summary.split('styles: ' + String.fromCharCode(96))[1].split(String.fromCharCode(96))[0],
);
write('src/form-field/types.ts', summary.match(/export interface NeuFormSummaryError[^}]+}/)[0] + '\n');

write('src/signature-pad/signature-pad.css', inlineStyles('signature-pad')[0]);
for (const name of ['terminal', 'signature-pad', 'splitter']) {
  const text = source(name + '/neu-' + name + '.component.ts');
  write(
    'src/' + name + '/types.ts',
    text.match(/export (?:interface [^{]+\{[^}]*\}|type [^;]+;)/g).join('\n') + '\n',
  );
}

for (const suffix of ['types', 'engine']) {
  const path = 'virtual-list/neu-virtual-list.' + suffix + '.ts';
  write('src/' + path, source(path));
}
write(
  'src/carousel/types.ts',
  source('carousel/neu-carousel.component.ts')
    .match(/export interface [^{]+\{[^}]*\}/g)
    .join('\n') + '\n',
);

write('src/saved-views/saved-views.css', inlineStyles('saved-views')[0]);
write('src/json-editor/json-editor.css', inlineStyles('json-editor')[0]);
write('src/code-block/neu-clipboard.ts', source('code-block/neu-clipboard.ts'));
write(
  'src/saved-views/types.ts',
  source('saved-views/neu-saved-views.component.ts').match(/export interface NeuSavedView[^}]+}/)[0] +
    '\n',
);

for (const name of ['neu-option-foundation', 'neu-option-interaction-foundations']) {
  const file = 'internal/' + name + '.ts';
  write(
    'src/' + file,
    source(file).replaceAll('@neural-ui/core/option-api', '../option-api/neu-option-api'),
  );
}

const controlsDir = 'table/internal/features/query-controls/';
for (const part of ['host', 'controls']) {
  const name = 'table-query-' + part;
  const original = source(controlsDir + 'neu-' + name + '.component.ts');
  write(
    'src/table/internal/query-ui/' + name + '.css',
    original.match(/styles:\s*['\x60]([^\x60]+?)['\x60],\s*\}\)/)[1],
  );
}

write(
  'src/table/internal/query-ui/table-checkbox.css',
  source('table/internal/features/selection/neu-table-checkbox.component.ts').match(
    /styles: '([^']+)'/,
  )[1],
);

for (const file of [
  'slider/neu-slider.math.ts',
  'mention/neu-mention-token.ts',
  'phone-input/neu-phone-input.value.ts',
])
  write('src/' + file, source(file));
write(
  'src/mention/types.ts',
  source('mention/neu-mention.component.ts').match(/export interface NeuMentionSuggestion[^}]+}/)[0] +
    '\n',
);

write(
  'src/data-view/types.ts',
  source('data-view/neu-data-view.component.ts')
    .split('export type NeuDataViewMode')
    .slice(1)
    .map((s) => 'export type NeuDataViewMode' + s.split('@Directive')[0])
    .join(''),
);
write('src/toast/neu-toast.types.ts', source('toast/neu-toast.types.ts'));
write('src/internal/neu-semantic-icons.ts', source('internal/neu-semantic-icons.ts'));

for (const f of [
  'image-cropper/neu-image-cropper.geometry.ts',
  'image-cropper/neu-image-cropper.component.css',
])
  write('src/' + f, source(f));

const dragCdk = readFileSync('node_modules/@angular/cdk/fesm2022/drag-drop.mjs', 'utf8');
const dragStyles = dragCdk.match(/styles: \[("@layer cdk-resets [^"]*cdk-drag-preview[^"]*")\]/);
assert.ok(dragStyles);
write('src/drag-drop/drag-drop.css', JSON.parse(dragStyles[1]));
write('src/drag-drop/LICENSE', readFileSync('node_modules/@angular/cdk/LICENSE'));

write('src/scheduler/scheduler.css', inlineStyles('scheduler')[0]);

write('src/file-manager/file-manager.css', inlineStyles('file-manager')[0]);

write('src/barcode-scanner/barcode-scanner.css', inlineStyles('barcode-scanner')[0]);

write('src/data-importer/data-importer.css', inlineStyles('data-importer')[0]);

write('src/tour/tour.css', inlineStyles('tour')[0]);

write('src/filter-builder/filter-builder.css', inlineStyles('filter-builder')[0]);

write('src/pdf-viewer/pdf-viewer.css', inlineStyles('pdf-viewer')[0]);

write(
  'src/tree-table/internal/renderer/tree-table-checkbox.css',
  source('tree-table/internal/features/selection/neu-tree-table-checkbox.component.ts')
    .split('styles: ' + String.fromCharCode(96))[1]
    .split(String.fromCharCode(96))[0],
);

write(
  'src/table/internal/query-ui/table-advanced-filter-builder.css',
  source('table/internal/features/advanced-filters/neu-table-advanced-filter-builder.component.ts')
    .split('styles: ' + String.fromCharCode(96))[1]
    .split(String.fromCharCode(96))[0],
);

if (verify) console.log(checked.size, 'files match the pinned reference');
