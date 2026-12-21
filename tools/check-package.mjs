import {checkVirtualScroll} from './check-virtual-scroll.mjs';
import assert from 'node:assert/strict';
import { checkDropzoneNames } from './check-dropzone-names.mjs';
import { checkViewer } from './check-viewer.mjs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, mkdtempSync, lstatSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const version = pkg.version;
assert.equal(pkg.name, '@neural-ui/vue');
assert.match(version, /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-beta\.[1-9]\d*)?$/);
if (process.env.GITHUB_REF_TYPE === 'tag') assert.equal(process.env.GITHUB_REF_NAME, 'v' + version);
assert.equal(pkg.private, undefined);
assert.equal(pkg.license, 'MIT');
assert.equal(pkg.repository.url, 'git+https://github.com/PedroMorenoTrujillo/neural-ui-vue.git');
assert.deepEqual(pkg.publishConfig, { access: 'public', tag: version.includes('-beta.') ? 'beta' : 'latest' });
assert.ok(!Object.keys(pkg.dependencies).some(k => k.startsWith('@angular/') || /^react(?:-dom)?$/.test(k)));

const registry = 'https://registry.npmjs.org/';
const npm = (args, cwd = process.cwd()) =>
  execFileSync('npm', [...args, '--ignore-scripts', '--no-fund', '--no-audit', '--registry=' + registry], {
    cwd, encoding: 'utf8', maxBuffer: 8e6, timeout: 180000,
  });
const folder = resolve('.parity', 'package');
mkdirSync(folder, { recursive: true });
const [pack] = JSON.parse(npm(['pack', '--json', '--pack-destination', folder]));
const archive = join(folder, pack.filename);
const bytes = readFileSync(archive);
assert.equal(pack.filename, 'neural-ui-vue-' + version + '.tgz');
assert.equal(pack.integrity, 'sha512-' + createHash('sha512').update(bytes).digest('base64'));
const files = pack.files.map(f => f.path).sort();
assert.deepEqual(files, ['package.json', 'README.md', 'LICENSE', 'THIRD_PARTY_NOTICES.md',
  ...readdirSync('dist', { recursive: true }).filter(f => lstatSync(join('dist', f)).isFile()).map(f => 'dist/' + f)
].sort());
for (const name of files) {
  assert.ok(lstatSync(name).isFile());
  if (!name.startsWith('dist/')) continue;
  assert.match(name, /^dist\/(?:[A-Za-z0-9._-]+\.(?:js|css)|types\/[\w./-]+\.d\.ts)$/);
  const source = readFileSync(name, 'utf8');
  assert.doesNotMatch(source, /(?:\/Users\/|\/private\/tmp\/|file:\/\/\/|BEGIN [\w ]+PRIVATE KEY|npm_[\w-]{25,}|github_pat_|ghp_[\w-]{25,})/);
  if (name.endsWith('.js')) assert.doesNotMatch(source, /(?:from\s*|import\s*\()['"](?:@angular\/|react(?:-dom)?['"])/);
}
for (const required of ['dist/neural.js', 'dist/neural.css', 'dist/types/index.d.ts']) assert.ok(files.includes(required));
const cwd = mkdtempSync(join(tmpdir(), 'neu-vue-package-'));
const write = (file, content) => writeFileSync(join(cwd, file), content);
write('package.json', JSON.stringify({
  name: 'vue-standalone-consumer', private: true, type: 'module',
  dependencies: { vue: createRequire(import.meta.url)('vue/package.json').version }
}));
npm(['install', '--save-exact', archive], cwd);
const installed = join(cwd,'node_modules/@neural-ui/vue');
assert.equal(realpathSync(installed), realpathSync(cwd) + '/node_modules/@neural-ui/vue');
assert.equal(JSON.parse(readFileSync(join(installed, 'package.json'))).version, version);
for (const file of files) assert.ok(readFileSync(file).equals(readFileSync(join(installed,file))), 'Installed file differs: ' + file);
write('consumer.vue',readFileSync('tests/consumer.vue','utf8'));
const examples = [...readFileSync('README.md', 'utf8').matchAll(/```vue\n([\s\S]*?)\n```/g)];
assert.ok(examples.length >= 2);
examples.forEach(([, source], i) => write('Readme' + i + '.vue', source));
write('tsconfig.json', JSON.stringify({
  compilerOptions:{strict:true,module:'ESNext',target:'ES2022',moduleResolution:'Bundler',types:[],skipLibCheck:false},
  vueCompilerOptions:{strictTemplates:true},include:['*.vue']
}));
execFileSync(resolve('node_modules/.bin/vue-tsc'),['--noEmit'],{cwd,stdio:'inherit'});
write('consumer.mjs', `import { createSSRApp, h } from 'vue';
import { NeuButton, NeuSelect, NeuTable } from '@neural-ui/vue';
import { renderToString } from 'vue/server-renderer';
const app = createSSRApp({ render: () => h('main', [
  h(NeuButton, { type: 'reset' }, () => 'Reset'),
  h(NeuSelect, { mode: 'multiple', label: 'Destinations', options: [{value:1,label:'Madrid'}], value:[1] }),
  h(NeuTable, { columns:[{id:'city',field:'city',header:'City'}],data:[{id:1,city:'Lisboa'}],rowKey:r=>r.id })
]) });
export const html = await renderToString(app);`);
const {html} = await import(pathToFileURL(join(cwd, 'consumer.mjs')));
assert.match(html, /<button[^>]+type="reset"/);
assert.match(html,/Madrid/);
assert.match(html,/Lisboa/);
await checkViewer(cwd);
await checkDropzoneNames(cwd);
await checkVirtualScroll(cwd);
writeFileSync(join(folder, 'manifest.json'), JSON.stringify({ version, filename: pack.filename, integrity: pack.integrity, size: bytes.length, files },null,2)+'\n');
console.log({version,files:files.length,size:bytes.length,integrity:pack.integrity,readmeExamples:examples.length});
