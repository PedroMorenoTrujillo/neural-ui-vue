<script setup lang="ts">
import { computed, inject } from 'vue';
const props = withDefaults(
  defineProps<{
    value: string;
    label?: string;
    errorLabel?: string;
    size?: number;
    correction?: 'L' | 'M' | 'Q' | 'H';
  }>(),
  { size: 192, correction: 'M' },
);
import { encode } from 'uqr';
import { NEURAL_LOCALE } from '../foundation/locale';
const es = inject(NEURAL_LOCALE, 'en').toLowerCase().startsWith('es');
const symbol = computed(() => {
  if (!props.value || props.value.length > 7089) return null;
  try {
    const { data } = encode(props.value, { border: 4, ecc: props.correction, boostEcc: false });
    const path = data
      .map((row, y) => row.map((dark, x) => (dark ? 'M' + x + ' ' + y + 'h1v1h-1z' : '')).join(''))
      .join('');
    return { viewBox: '0 0 ' + data.length + ' ' + data.length, path };
  } catch {
    return null;
  }
});
function toSvg() {
  const qr = symbol.value;
  return qr
    ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
        qr.viewBox +
        '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="' +
        qr.path +
        '"/></svg>'
    : null;
}
defineExpose({ toSvg });
</script>
<template>
  <neu-qr-code
    ><svg
      v-if="symbol"
      role="img"
      :aria-label="label ?? (es ? 'Código QR' : 'QR code')"
      :width="size"
      :height="size"
      :viewBox="symbol.viewBox"
      shape-rendering="crispEdges"
    >
      <rect width="100%" height="100%" fill="white" />
      <path :d="symbol.path" fill="black" /></svg
    ><span v-else-if="value" role="alert">{{
      errorLabel ?? (es ? 'El contenido es demasiado largo.' : 'The content is too long.')
    }}</span></neu-qr-code
  >
</template>
<style scoped src="./qr-code.css"></style>
