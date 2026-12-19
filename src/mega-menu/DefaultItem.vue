<script setup lang="ts">
import IconOutlet from '../internal/IconOutlet.vue';
import NeuBadge from '../badge/BadgeControl.vue';
import type { NeuMegaMenuItem, NeuMegaMenuLeaf } from './types';
defineProps<{ item: NeuMegaMenuItem | NeuMegaMenuLeaf }>();
</script>
<template>
  <template v-if="item.icon"
    ><IconOutlet
      class="neu-mega-menu__icon"
      size="1rem"
      aria-hidden="true"
      :icon="item.icon"
      v-bind="{ '^size': '1rem' }" /></template
  ><span class="neu-mega-menu__label">{{ item.label }}</span
  ><template v-if="item.badge != null"
    ><NeuBadge class="neu-mega-menu__badge" size="sm" v-bind="{ '^size': 'sm' }">{{
      item.badge
    }}</NeuBadge></template
  >
</template>
