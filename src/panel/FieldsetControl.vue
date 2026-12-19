<script setup lang="ts">
import RetainedBody from '../internal/RetainedBody.vue';
import { computed, ref } from 'vue';
const props = withDefaults(
  defineProps<{ legend?: string; disabled?: boolean; collapsible?: boolean; collapsed?: boolean }>(),
  { collapsed: undefined },
);
import { useNeuId } from '../internal/id';
const legendId = useNeuId('neu-fieldset-legend-'),
  contentId = useNeuId('neu-fieldset-content-');
const internal = ref(false);
const effectiveCollapsed = computed(() => props.collapsible && (props.collapsed ?? internal.value));
const emit = defineEmits<{ collapsedChange: [boolean] }>();
function toggle() {
  if (!props.collapsible || props.disabled) return;
  const next = !effectiveCollapsed.value;
  if (props.collapsed === undefined) internal.value = next;
  emit('collapsedChange', next);
}
defineExpose({ toggle, effectiveCollapsed });
</script>
<template>
  <neu-fieldset class="neu-fieldset-host"
    ><fieldset class="neu-fieldset" :disabled="disabled"
      ><legend v-if="legend" :id="legendId"
        ><button
          v-if="collapsible"
          class="neu-fieldset__toggle"
          type="button"
          :disabled="disabled"
          :aria-expanded="!effectiveCollapsed"
          :aria-controls="contentId"
          @click="toggle"
          ><svg
            aria-hidden="true"
            class="neu-fieldset__indicator"
            width="1em"
            height="1em"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="6 9 12 15 18 9" /></svg
          ><span>{{ legend }}</span></button
        ><template v-else>{{ ' ' + legend + ' ' }}</template></legend
      ><KeepAlive
        ><RetainedBody
          v-if="!effectiveCollapsed"
          class="neu-fieldset__content"
          :id="contentId"
          :role="collapsible ? 'region' : undefined"
          :aria-labelledby="collapsible ? legendId : undefined"
          ><slot /></RetainedBody></KeepAlive></fieldset
  ></neu-fieldset>
</template>
