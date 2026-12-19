<script setup lang="ts">
import { computed, ref } from 'vue';
const props = withDefaults(
  defineProps<{
    name?: string;
    src?: string;
    alt?: string;
    shape?: 'circle' | 'square';
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    color?: 'blue' | 'violet' | 'green' | 'amber' | 'red' | 'slate';
    status?: 'online' | 'offline' | 'busy' | 'away' | '';
  }>(),
  { name: '', shape: 'circle', size: 'md', color: 'blue' },
);
const failed = ref('');
const image = computed(() => props.src && failed.value !== props.src);
const initials = computed(() => {
  const n = props.name.trim().normalize('NFC');
  if (!n) return '?';
  const parts = n.split(/\s+/);
  return parts.length === 1
    ? Array.from(n).slice(0, 2).join('').toUpperCase()
    : (Array.from(parts[0])[0] + Array.from(parts.at(-1)!)[0]).toUpperCase();
});
</script>
<template>
  <neu-avatar class="neu-avatar-host"
    ><span
      class="neu-avatar"
      :class="['neu-avatar--' + size, 'neu-avatar--' + shape, !image && 'neu-avatar--' + color]"
      :aria-label="alt || name || undefined"
      :role="alt || name ? 'img' : undefined"
      :aria-hidden="alt || name ? undefined : true"
      ><img v-if="image" class="neu-avatar__img" :src="src" alt="" @error="failed = src || ''" /><span
        v-else
        class="neu-avatar__initials"
        aria-hidden="true"
        >{{ initials }}</span
      ></span
    ><span
      v-if="status"
      class="neu-avatar__status"
      :class="'neu-avatar__status--' + status"
      aria-hidden="true"
  /></neu-avatar>
</template>
<style lang="scss" src="./neu-avatar.component.scss"></style>
