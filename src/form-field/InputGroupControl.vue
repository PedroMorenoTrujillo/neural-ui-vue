<script setup lang="ts">
const props = withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg'; attached?: boolean }>(), {
  size: 'md',
  attached: true,
});
</script>
<template>
  <neu-input-group
    class="neu-input-group"
    :class="['neu-input-group--' + size, { 'neu-input-group--attached': attached }]"
    ><slot
  /></neu-input-group>
</template>
