<script setup lang="ts">
import { shallowRef, inject, ref, onBeforeUnmount } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import NeuButton from '../button/ButtonControl.vue';
import NeuUploader from '../uploader/UploaderControl.vue';
import type { NeuBarcodeResult } from './types';
const es = inject(NEURAL_LOCALE, 'en-US').toLowerCase().startsWith('es');
const preview = ref<HTMLVideoElement>();
const picker = ref<InstanceType<typeof NeuUploader>>();
const props = withDefaults(defineProps<{ allowImage?: boolean }>(), { allowImage: true });
const dispatch = defineEmits<{ scanned: [NeuBarcodeResult]; scanError: [string] }>();
const active = shallowRef(false);
const scan = shallowRef<NeuBarcodeResult | null>(null);
const error = shallowRef('');
let cameraStream: MediaStream | undefined;
let timer: ReturnType<typeof setTimeout>;
let generation = 0;
function stop(): void {
  generation++;
  clearTimeout(timer);
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = undefined;
  const video = preview.value;
  if (video) video.srcObject = null;
  active.value = false;
}
function reset(): number {
  stop();
  error.value = '';
  scan.value = null;
  return generation;
}
async function start(): Promise<void> {
  const id = reset();
  // Coalesce an immediate permission failure with the initiating click so the trigger retains focus.
  queueMicrotask(() => {
    if (id === generation) active.value = true;
  });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    if (id !== generation) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    cameraStream = stream;
    const video = preview.value!;
    video.srcObject = stream;
    await video.play();
    if (id === generation) await readFrame(video, id);
  } catch {
    if (id === generation)
      fail(es ? 'Cámara no disponible. Revisa los permisos.' : 'Camera unavailable. Check permissions.');
  }
}
async function scanFile(file?: File): Promise<void> {
  const id = reset();
  if (!file) return;
  try {
    const bitmap = await createImageBitmap(file);
    try {
      if (id === generation) await readFrame(bitmap, id);
    } finally {
      bitmap.close();
    }
  } catch {
    if (id === generation) fail(es ? 'No se pudo leer la imagen.' : 'Could not read the image.');
  }
}
function fail(message: string): void {
  stop();
  scan.value = null;
  error.value = message;
  dispatch('scanError', message);
}
async function readFrame(frame: ImageBitmap | HTMLVideoElement, id: number): Promise<void> {
  const camera = frame instanceof HTMLVideoElement;
  let decoding = false;
  try {
    const z = await import('@zxing/library');
    if (id !== generation) return;
    const w = camera ? frame.videoWidth : frame.width;
    const h = camera ? frame.videoHeight : frame.height;
    const scale = Math.min(1, 1280 / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw Error();
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const pixels = new Uint8ClampedArray(canvas.width * canvas.height);
    for (let i = 0; i < pixels.length; i++)
      pixels[i] = (data[i * 4] + data[i * 4 + 1] * 2 + data[i * 4 + 2]) >> 2;
    const bitmap = new z.BinaryBitmap(
      new z.HybridBinarizer(new z.RGBLuminanceSource(pixels, canvas.width, canvas.height)),
    );
    decoding = true;
    const hit = new z.MultiFormatReader().decode(bitmap);
    const result = { text: hit.getText(), format: z.BarcodeFormat[hit.getBarcodeFormat()] };
    stop();
    scan.value = result;
    dispatch('scanned', result);
  } catch {
    if (id !== generation) return;
    if (camera && decoding && cameraStream?.active) {
      timer = setTimeout(() => void readFrame(frame, id), 300);
    } else fail(es ? 'No se encontró un código legible.' : 'No readable code found.');
  }
}
onBeforeUnmount(stop);
defineExpose({ stop, start });
</script>
<template>
  <neu-barcode-scanner
    ><div class="frame" :class="{ streaming: active }"
      ><video
        v-bind="{ '^muted': '', '^playsinline': '' }"
        :hidden="!active"
        :aria-label="es ? 'Cámara' : 'Camera'"
        ref="preview"
      /><template v-if="!active"
        ><div class="symbol"
          ><svg
            width="46"
            height="46"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M7 9v6m3-6v6m4-6v6m3-6v6"
            /></svg></div></template
      ><div role="status"
        ><template v-if="scan"
          ><strong>{{ scan.text }}</strong
          ><span>{{ scan.format }}</span></template
        ><template v-else-if="active"
          >{{ ' ' }}{{ es ? 'Enfoca el código' : 'Point at a code' }}{{ ' ' }}</template
        ><template v-else
          ><strong>{{ es ? 'Escanea un código' : 'Scan a code' }}</strong
          ><span>{{
            allowImage
              ? es
                ? 'Usa la cámara o elige una imagen con un código QR o de barras.'
                : 'Use the camera or choose an image of a QR code or barcode.'
              : es
                ? 'Activa la cámara y centra el código en el visor.'
                : 'Open the camera and center the code in the frame.'
          }}</span></template
        ></div
      ><div class="sources"
        ><template v-if="active"
          ><NeuButton
            size="sm"
            tone="neutral"
            type="button"
            variant="outline"
            @click="stop()"
            v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'outline' }"
            >{{ ' ' }}{{ es ? 'Detener cámara' : 'Stop camera' }}{{ ' ' }}</NeuButton
          ></template
        ><template v-else
          ><NeuButton
            size="sm"
            type="button"
            :variant="allowImage ? 'outline' : 'solid'"
            @click="start()"
            v-bind="{ '^size': 'sm' }"
            ><svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M3 7h4l2-3h6l2 3h4v13H3zM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0" /></svg
            >{{ ' ' }}{{ es ? 'Abrir cámara' : 'Open camera' }}{{ ' ' }}</NeuButton
          ></template
        ><template v-if="allowImage"
          ><NeuUploader
            accept=".png,.jpeg,.jpg,.webp"
            :multiple="false"
            :dropzone="false"
            :showPickerText="true"
            :showProgress="false"
            :chooseLabel="es ? 'Elegir imagen' : 'Choose image'"
            :removeAriaLabel="es ? 'Quitar imagen' : 'Remove image'"
            :invalidTypeMessage="
              es ? 'Elige una imagen PNG, JPEG o WebP.' : 'Choose a PNG, JPEG or WebP image.'
            "
            @filesSelected="
              scanFile($event[0]);
              picker?.clearFiles();
            "
            @filesRejected="fail($event[0].message)"
            ref="picker"
            v-bind="{ '^accept': '.png,.jpeg,.jpg,.webp' }" /></template></div
      ><template v-if="error"
        ><span role="alert">{{ error }}</span></template
      ></div
    ></neu-barcode-scanner
  >
</template>
<style scoped src="./barcode-scanner.css"></style>
