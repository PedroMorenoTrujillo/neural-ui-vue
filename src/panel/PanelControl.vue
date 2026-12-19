<script setup lang="ts">
import RetainedBody from '../internal/RetainedBody.vue';
import { computed, ref } from 'vue';
const props = withDefaults(
  defineProps<{
    header?: string;
    collapsible?: boolean;
    expandLabel?: string;
    collapseLabel?: string;
    collapsed?: boolean;
    initialCollapsed?: boolean;
  }>(),
  { expandLabel: 'Expand', collapseLabel: 'Collapse', collapsed: undefined },
);
import { useNeuId } from '../internal/id';
const bodyId = useNeuId('neu-panel-body-');
const controlled = props.collapsed !== undefined;
const internal = ref(props.initialCollapsed);
const effectiveCollapsed = computed(() => (controlled ? (props.collapsed ?? false) : internal.value));
const emit = defineEmits<{ collapsedChange: [boolean] }>();
function toggle() {
  if (!props.collapsible) return;
  const next = !effectiveCollapsed.value;
  if (!controlled) internal.value = next;
  emit('collapsedChange', next);
}
defineExpose({ toggle, effectiveCollapsed });
</script>
<template>
  <neu-panel class="neu-panel"
    ><section class="neu-panel__surface"
      ><header v-if="header || collapsible" class="neu-panel__header"
        ><h3 v-if="header">{{ header }}</h3
        ><button
          v-if="collapsible"
          type="button"
          @click="toggle"
          :aria-expanded="!effectiveCollapsed"
          :aria-controls="bodyId"
          >{{ ' ' + (effectiveCollapsed ? expandLabel : collapseLabel) + ' ' }}</button
        ></header
      ><KeepAlive
        ><RetainedBody v-if="!effectiveCollapsed" class="neu-panel__body" :id="bodyId"
          ><slot /></RetainedBody></KeepAlive></section
  ></neu-panel>
</template>
<style lang="scss" src="./neu-panel.component.scss"></style>
