<script setup lang="ts">
import {
  computed,
  ref,
  shallowRef,
  inject,
  watch,
  onMounted,
  onBeforeUnmount,
  nextTick,
  getCurrentInstance,
} from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import { nextNeuId, useNeuId } from '../internal/id';
import ConnectedPanel from '../internal/ConnectedPanel.vue';
import NeuButton from '../button/ButtonControl.vue';
import type { NeuTourStep } from './types';
const props = withDefaults(
  defineProps<{ steps: readonly NeuTourStep[]; index?: number; open?: boolean }>(),
  { index: 0, open: false },
);
const emit = defineEmits<{
  indexChange: [number];
  dismissed: [];
  completed: [];
  targetMissing: [string];
}>();
const id = useNeuId('neu-tour-');
const app = getCurrentInstance()!.appContext.app;
const paneId = ref('');
const heading = ref<HTMLElement>();
const panel = ref<InstanceType<typeof ConnectedPanel>>();
const step = computed(() => (props.open ? props.steps[props.index] : undefined));
const target = shallowRef<HTMLElement | null>(null);
const marker = shallowRef<DOMRect | null>(null);
let opener: HTMLElement | null = null;
const labels = /^es(?:-|$)/i.test(inject(NEURAL_LOCALE, 'en'))
  ? {
      skip: 'Omitir',
      back: 'Anterior',
      next: 'Siguiente',
      done: 'Terminar',
      progress: (current: number, total: number) => `Paso ${current} de ${total}`,
    }
  : {
      skip: 'Skip',
      back: 'Previous',
      next: 'Next',
      done: 'Done',
      progress: (current: number, total: number) => `Step ${current} of ${total}`,
    };
function focusEdge(last: boolean) {
  const buttons = heading.value?.parentElement?.querySelectorAll('button');
  if (buttons) buttons[last ? buttons.length - 1 : 0]?.focus();
}
function restore() {
  opener?.focus();
  opener = null;
}
onBeforeUnmount(restore);
function keydown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  emit('dismissed');
}
onMounted(() =>
  watch(
    step,
    (current, _, cleanup) => {
      if (!current) {
        target.value = null;
        marker.value = null;
        restore();
        return;
      }
      let element: HTMLElement | null = null;
      let visible: HTMLElement | null | undefined;
      let frame = 0;
      function update() {
        const rect =
          element?.isConnected && element.checkVisibility?.({ visibilityProperty: true }) !== false
            ? element.getBoundingClientRect()
            : null;
        const box = rect?.width && rect.height ? rect : null;
        const next = box ? element : null;
        if (visible !== next) {
          visible = next;
          if (next) {
            if (!target.value) {
              opener = document.activeElement as HTMLElement;
              paneId.value ||= nextNeuId(app, 'cdk-overlay-');
            }
            next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            nextTick(() => {
              panel.value?.position();
              heading.value?.focus();
            });
          } else {
            restore();
            emit('targetMissing', current!.targetId);
          }
          target.value = next;
        }
        const old = marker.value;
        if (
          old?.top === box?.top &&
          old?.left === box?.left &&
          old?.height === box?.height &&
          old?.width === box?.width
        )
          return;
        marker.value = box;
        panel.value?.position();
      }
      const sizes = window.ResizeObserver ? new ResizeObserver(update) : null;
      function track() {
        update();
        frame = requestAnimationFrame(track);
      }
      function resolve() {
        const found = document.getElementById(current!.targetId);
        if (found === element && visible !== undefined) return;
        cancelAnimationFrame(frame);
        sizes?.disconnect();
        element = found;
        if (found) sizes?.observe(found);
        update();
        if (found) frame = requestAnimationFrame(track);
      }
      function resize() {
        const box = target.value?.getBoundingClientRect();
        if (box && (box.top < 0 || box.left < 0 || box.bottom > innerHeight || box.right > innerWidth))
          target.value?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        update();
      }
      const observer = new MutationObserver(resolve);
      resolve();
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['id'],
      });
      window.addEventListener('scroll', update, { capture: true, passive: true });
      window.addEventListener('resize', resize, { passive: true });
      cleanup(() => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        sizes?.disconnect();
        window.removeEventListener('scroll', update, true);
        window.removeEventListener('resize', resize);
      });
    },
    { immediate: true, flush: 'post' },
  ),
);
</script>
<template>
  <neu-tour>
    <ConnectedPanel
      ref="panel"
      v-if="target && step"
      :pane-id="paneId"
      :origin="target"
      align="start"
      start-only
      :margin="12"
      backdrop-class="cdk-overlay-backdrop-noop-animation"
      @attached="heading?.focus()"
      @keydown="keydown"
    >
      <template #backdrop
        ><div
          v-if="marker"
          class="neu-tour__marker"
          aria-hidden="true"
          :style="{
            left: marker.left + 'px',
            top: marker.top + 'px',
            width: marker.width + 'px',
            height: marker.height + 'px',
          }"
      /></template>
      <div
        tabindex="0"
        class="cdk-visually-hidden cdk-focus-trap-anchor"
        aria-hidden="true"
        @focus="focusEdge(true)"
      />
      <section
        role="dialog"
        aria-modal="true"
        cdktrapfocus=""
        :aria-labelledby="id + '-title'"
        :aria-describedby="id + '-progress ' + id + '-description'"
      >
        <p class="neu-tour__progress" :id="id + '-progress'">{{
          labels.progress(index + 1, steps.length)
        }}</p>
        <h2 :id="id + '-title'" tabindex="-1" cdkfocusinitial="" ref="heading">{{ step.title }}</h2>
        <p :id="id + '-description'">{{ step.description }}</p>
        <div class="neu-tour__actions">
          <NeuButton
            type="button"
            size="sm"
            tone="neutral"
            variant="ghost"
            v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
            @neuClick="emit('dismissed')"
            >{{ labels.skip }}</NeuButton
          >
          <NeuButton
            v-if="index > 0"
            type="button"
            size="sm"
            tone="neutral"
            variant="outline"
            v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'outline' }"
            @neuClick="emit('indexChange', index - 1)"
            >{{ ' ' + labels.back + ' ' }}</NeuButton
          >
          <NeuButton
            v-if="index + 1 < steps.length"
            type="button"
            size="sm"
            v-bind="{ '^size': 'sm' }"
            @neuClick="emit('indexChange', index + 1)"
            >{{ labels.next }}</NeuButton
          >
          <NeuButton
            v-else
            type="button"
            size="sm"
            v-bind="{ '^size': 'sm' }"
            @neuClick="emit('completed')"
            >{{ labels.done }}</NeuButton
          >
        </div></section
      >
      <div
        tabindex="0"
        class="cdk-visually-hidden cdk-focus-trap-anchor"
        aria-hidden="true"
        @focus="focusEdge(false)"
      />
    </ConnectedPanel>
  </neu-tour>
</template>
<style scoped src="./tour.css"></style>
