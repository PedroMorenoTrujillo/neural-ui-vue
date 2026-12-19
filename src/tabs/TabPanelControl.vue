<script setup lang="ts">
import RetainedBody from '../internal/RetainedBody.vue';
import { computed, inject } from 'vue';
const props = defineProps<{ tabId: NeuTabKey }>();
import { tabsKey, type NeuTabKey } from './types';
import { useNeuId } from '../internal/id';
const tabs = inject(tabsKey, null);
const uid = useNeuId('neu-tab-panel-');
const isActive = computed(() => tabs?.isTabActive(props.tabId) ?? false);
const panelId = computed(() => tabs?.tabPanelId(props.tabId) ?? uid + '-panel');
const buttonId = computed(() => tabs?.tabButtonId(props.tabId) ?? uid + '-tab');
defineExpose({ isActive, panelId, buttonId });
</script>
<template>
  <neu-tab-panel
    ><KeepAlive
      ><RetainedBody
        v-if="isActive"
        class="neu-tab-panel"
        role="tabpanel"
        :id="panelId"
        :aria-labelledby="buttonId"
        ><slot /></RetainedBody></KeepAlive
  ></neu-tab-panel>
</template>
