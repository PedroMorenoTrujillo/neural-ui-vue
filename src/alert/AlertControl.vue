<script setup lang="ts">
import { computed, ref } from 'vue';
const props = withDefaults(
  defineProps<{
    tone?: 'neutral' | 'success' | 'info' | 'warning' | 'danger';
    variant?: 'soft' | 'outline';
    title?: string;
    icon?: string | null;
    showIcon?: boolean;
    closable?: boolean;
    closeLabel?: string;
  }>(),
  { tone: 'info', variant: 'soft', showIcon: true, closeLabel: 'Close alert' },
);
import IconOutlet from '../internal/IconOutlet.vue';
import {
  neuStructuralIconPath as path,
  neuSemanticIconText as text,
} from '../internal/neu-icon-fallbacks';
import ButtonControl from '../button/ButtonControl.vue';
const emit = defineEmits<{ closed: [] }>();
const dismissed = ref(false);
const symbol = computed(
  () =>
    props.icon ||
    {
      neutral: 'status-info',
      info: 'status-info',
      success: 'status-success',
      warning: 'status-warning',
      danger: 'status-error',
    }[props.tone],
);
function dismiss() {
  if (!dismissed.value) {
    dismissed.value = true;
    emit('closed');
  }
}
defineExpose({ dismiss });
</script>
<template>
  <neu-alert
    class="neu-alert"
    :class="[
      'neu-alert--' + tone,
      'neu-alert--' + variant,
      {
        'neu-alert--closable': closable,
        'neu-alert--with-icon': showIcon,
        'neu-alert--with-title': !!title,
        'neu-alert--dismissed': dismissed,
      },
    ]"
    :role="tone === 'danger' ? 'alert' : 'status'"
    :aria-live="tone === 'danger' ? 'assertive' : 'polite'"
    ><template v-if="!dismissed"
      ><span v-if="showIcon" class="neu-alert__icon" aria-hidden="true"
        ><IconOutlet
          :icon="symbol"
          :fallback-path="path(symbol)"
          :fallback-text="text(symbol)"
          size="1.1em"
          v-bind="{ '^size': '1.1em' }" /></span
      ><div class="neu-alert__body"
        ><strong v-if="title" class="neu-alert__title">{{ title }}</strong
        ><div class="neu-alert__content"><slot /></div><slot name="actions" /></div
      ><ButtonControl
        v-if="closable"
        class="neu-alert__close"
        tone="neutral"
        variant="ghost"
        size="sm"
        v-bind="{ '^tone': 'neutral', '^variant': 'ghost', '^size': 'sm' }"
        icon-only
        :aria-label="closeLabel"
        @neu-click="dismiss"
        ><IconOutlet
          :icon="'close'"
          :fallback-path="path('close')"
          :fallback-text="text('close')"
          size="14px"
          v-bind="{ '^size': '14px' }"
          aria-hidden="true" /></ButtonControl></template
  ></neu-alert>
</template>
