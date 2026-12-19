<script setup lang="ts">
const props = defineProps<{ ariaLabel?: string; ariaLabelledBy?: string }>();
</script>
<template>
  <neu-avatar-group
    class="neu-avatar-group"
    :role="ariaLabel || ariaLabelledBy ? 'group' : undefined"
    :aria-label="ariaLabel || undefined"
    :aria-labelledby="ariaLabelledBy || undefined"
    ><slot
  /></neu-avatar-group>
</template>
<style lang="scss" src="./neu-avatar-group.component.scss"></style>
