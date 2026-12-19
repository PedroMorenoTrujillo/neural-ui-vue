import { browser, mount } from '../browser.mjs';
import { comparator } from '../compare.mjs';
import { renderToString } from 'vue/server-renderer';
import { fixture } from './vue.ts';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
const b = await browser();
try {
  const sessions = [
    await mount(b, 'angular', '', 'barcode/'),
    await mount(b, 'vue', await renderToString(fixture()), 'barcode/'),
  ];
  const { both, compare, report, failures, accessibility } = await comparator(sessions);
  const step = async (name, action) => {
    if (action) await both(action);
    await compare('barcode-' + name);
  };
  const state = (i) => step(String(i), (p) => p.evaluate((n) => window.state(n), i));
  await step('initial');
  await accessibility('scanner');
  const camera = (p) => p.getByRole('button', { name: 'Open camera' }).click();
  await both((p) =>
    p.evaluate(() => {
      window.streams = [];
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, 256, 256);
      window.sourceCanvas = canvas;
      Object.defineProperty(navigator, 'mediaDevices', {
        value: {
          getUserMedia: async (opts) => {
            window.constraints = opts;
            if (window.permission !== 'ok') throw Error('denied');
            const stream = canvas.captureStream(10);
            window.streams.push(stream);
            const update = setInterval(() => {
              if (!stream.active) {
                clearInterval(update);
                return;
              }
              ctx.drawImage(canvas, 0, 0);
            }, 60);
            return stream;
          },
        },
      });
    }),
  );
  await step('denied', camera);
  await both((p) => p.evaluate(() => (window.permission = 'ok')));
  await step('stream', camera);
  await step('stop', (p) => p.getByRole('button', { name: 'Stop camera' }).click());
  await both(async (p) => assert.equal(await p.evaluate(() => window.streams[0].active), false));
  const { PNG } = await import('pngjs');
  const { encode } = await import('uqr');
  const { data } = encode('Neural-254', { border: 4, ecc: 'M' });
  const width = data.length * 8;
  const image = new PNG({ width, height: width });
  image.data.fill(255);
  const file = (name, buffer) => (p) =>
    p.locator('input[type=file]').setInputFiles({ name, mimeType: 'image/png', buffer });
  await step('blank', file('blank.png', PNG.sync.write(image)));
  await step('bad', file('bad.png', Buffer.from('bad')));
  await step('extension', file('bad.txt', Buffer.from('test')));
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++)
      if (data[y >> 3][x >> 3]) image.data.fill(0, 4 * (width * y + x), 4 * (width * y + x) + 3);
  await step('qr', file('qr.png', PNG.sync.write(image)));
  await both(async (p) =>
    assert.deepEqual(await p.evaluate(() => window.events.at(-1)), {
      text: 'Neural-254',
      format: 'QR_CODE',
    }),
  );
  await state('camera');
  await step('live', async (p) => {
    await p.evaluate(
      async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = window.sourceCanvas;
        c.width = c.height = img.width;
        c.getContext('2d').drawImage(img, 0, 0);
      },
      'data:image/png;base64,' + PNG.sync.write(image).toString('base64'),
    );
    await camera(p);
    await p
      .getByText('Neural-254')
      .waitFor()
      .catch(async (e) => {
        console.log(
          await p.evaluate(() => [
            window.events,
            document.querySelector('video')?.videoWidth,
            document.body.innerText,
          ]),
        );
        throw e;
      });
  });
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.streams.some((s) => s.active)), false),
  );
  await both((p) => p.evaluate(() => window.sourceCanvas.getContext('2d').fillRect(0, 0, 400, 400)));
  await step('restart', camera);
  await state('off');
  await both(async (p) =>
    assert.equal(await p.evaluate(() => window.streams.some((s) => s.active)), false),
  );
  for (const s of sessions) assert.deepEqual(s.errors, []);
  writeFileSync('.parity/barcode.json', JSON.stringify(report, null, 2));
  console.log(report.states.length, failures);
  assert.equal(failures.length, 0);
} finally {
  await b.close();
}
