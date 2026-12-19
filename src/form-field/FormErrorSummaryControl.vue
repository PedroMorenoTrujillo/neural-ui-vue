<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue';
const props = withDefaults(defineProps<{ errors?: readonly NeuFormSummaryError[]; title?: string }>(), {
  title: 'There is a problem',
});
import type { NeuFormSummaryError } from './types';
const summary = ref<HTMLElement>();
const url = ref('');
onMounted(() => (url.value = document.location.href.split('#')[0]));
let navigation = 0;
onBeforeUnmount(() => navigation++);
function focus() {
  nextTick(() => summary.value?.focus());
}
async function follow(e: MouseEvent, error: NeuFormSummaryError) {
  if (e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  const current = ++navigation;
  const active = () =>
    current === navigation && props.errors?.some((row) => row.controlId === error.controlId);
  const target = () => document.getElementById(error.controlId);
  if (!error.reveal) {
    target()?.focus();
    return;
  }
  try {
    await error.reveal();
  } catch {
    return;
  }
  if (!active()) return;
  const el = target();
  el?.focus();
  if (el && document.activeElement === el) return;
  await nextTick();
  if (active()) target()?.focus();
}
defineExpose({ focus });
</script>
<template>
  <neu-form-error-summary
    ><section v-if="errors?.length" ref="summary" tabindex="-1" :aria-label="title"
      ><p
        ><strong>{{ title }}</strong></p
      ><ul
        ><li v-for="(error, i) in errors" :key="i"
          ><a :href="url + '#' + encodeURIComponent(error.controlId)" @click="follow($event, error)">{{
            error.message
          }}</a></li
        ></ul
      ></section
    ></neu-form-error-summary
  >
</template>
<style scoped src="./form-error-summary.css"></style>
