<script setup lang="ts">
import { computed, ref, inject, shallowRef } from 'vue';
const props = defineProps<{
  disabled?: boolean;
  readonly?: boolean;
  label?: string;
  undoLabel?: string;
  clearLabel?: string;
}>();
import { NEURAL_LOCALE } from '../foundation/locale';
import NeuButton from '../button/ButtonControl.vue';
import type { NeuSignature, NeuSignaturePoint } from './types';
const es = inject(NEURAL_LOCALE, 'en').toLowerCase().startsWith('es');
const title = computed(() => props.label ?? (es ? 'Firma' : 'Signature'));
const value = defineModel<NeuSignature>('value', { default: () => [] });
const emit = defineEmits<{ touch: [] }>();
const surface = ref<SVGSVGElement>(),
  draft = shallowRef<readonly NeuSignaturePoint[]>([]);
let active: number | null = null;
const paths = computed(() => value.value.map(pathFor)),
  draftPath = computed(() => pathFor(draft.value));
function start(event: PointerEvent): void {
  if (active !== null || event.button !== 0 || props.disabled || props.readonly) return;
  const surface = event.currentTarget as SVGSVGElement;
  surface.setPointerCapture(event.pointerId);
  active = event.pointerId;
  move(event);
}

function move(event: PointerEvent): void {
  if (event.pointerId !== active) return;
  if (props.disabled || props.readonly) return cancel(event);
  const rect = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const x = clamp((event.clientX - rect.left) / rect.width);
  const y = clamp((event.clientY - rect.top) / rect.height);
  const last = draft.value.at(-1);
  if (!last || Math.abs(last.x - x) * 600 >= 0.5 || Math.abs(last.y - y) * 200 >= 0.5) {
    draft.value = [...draft.value, { x, y }];
  }
}

function finish(event: PointerEvent): void {
  move(event);
  if (active !== event.pointerId) return;
  const stroke = draft.value;
  cancel(event);
  if (stroke.length) {
    value.value = [...value.value, stroke];
    emit('touch');
  }
}

function cancel(event: PointerEvent): void {
  if (active !== event.pointerId) return;
  reset();
}

function focus(options?: FocusOptions): void {
  if (!props.disabled) surface.value?.focus(options);
}

/** Signal Forms owns the committed value. Discard only the unfinished stroke. */
function reset(): void {
  active = null;
  draft.value = [];
}

function undo(): void {
  if (!props.disabled && !props.readonly) value.value = value.value.slice(0, -1);
}

function clear(): void {
  if (!props.disabled && !props.readonly) value.value = [];
}

/** Render the committed strokes at double resolution, without screen controls. */
function toPng(): string | null {
  if (!value.value.length || typeof Path2D === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(2, 2);
  ctx.strokeStyle = '#142439';
  ctx.lineWidth = 3;
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const path of paths.value) ctx.stroke(new Path2D(path));
  return canvas.toDataURL('image/png');
}
function clamp(n: number): number {
  return Math.min(1, Math.max(0, n));
}

function pathFor(stroke: readonly NeuSignaturePoint[]): string {
  if (!stroke.length) return '';
  return (
    'M' +
    stroke.map((p) => Math.round(clamp(p.x) * 600) + ' ' + Math.round(clamp(p.y) * 200)).join('L') +
    'l0.01 0'
  );
}
defineExpose({ focus, reset, undo, clear, toPng });
</script>
<template>
  <neu-signature-pad
    ><div role="group" :aria-label="title"
      ><strong>{{ title }}</strong
      ><svg
        ref="surface"
        tabindex="-1"
        viewBox="0 0 600 200"
        role="img"
        :aria-label="title"
        :class="!disabled && !readonly ? 'writable' : undefined"
        @pointerdown="start"
        @pointermove="move"
        @pointerup="finish"
        @pointercancel="cancel"
        @lostpointercapture="cancel"
      >
        <g fill="none" stroke="#142439" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <path v-for="(path, i) in paths" :key="i" :d="path" />
          <path :d="draftPath" />
        </g></svg
      ><div v-if="!readonly" class="actions"
        ><NeuButton
          variant="outline"
          v-bind="{ '^variant': 'outline' }"
          :disabled="disabled || !value.length"
          @click="undo"
          >{{ ' ' + (undoLabel ?? (es ? 'Deshacer' : 'Undo')) + ' ' }}</NeuButton
        ><NeuButton
          variant="outline"
          v-bind="{ '^variant': 'outline' }"
          :disabled="disabled || !value.length"
          @click="clear"
          >{{ ' ' + (clearLabel ?? (es ? 'Borrar' : 'Clear')) + ' ' }}</NeuButton
        ><slot name="action" /></div></div
  ></neu-signature-pad>
</template>
<style scoped src="./signature-pad.css"></style>
