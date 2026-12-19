<script setup lang="ts">
const props = withDefaults(defineProps<{ items?: NeuBreadcrumbItem[]; separator?: string }>(), {
  items: () => [],
  separator: '/',
});
import type { NeuBreadcrumbItem } from './types';
import IconOutlet from '../internal/IconOutlet.vue';
import { useNavigation } from '../internal/navigation';
import { safeUrl } from '../internal/url';
const { href, navigate } = useNavigation();
</script>
<template>
  <neu-breadcrumb
    ><nav class="neu-breadcrumb" aria-label="Breadcrumb"
      ><ol class="neu-breadcrumb__list"
        ><li
          v-for="(item, index) in items"
          :key="index"
          class="neu-breadcrumb__item"
          :class="{ 'neu-breadcrumb__item--active': index === items.length - 1 }"
          ><template v-if="index !== items.length - 1"
            ><a
              v-if="item.route"
              class="neu-breadcrumb__link"
              :href="href(item.route)"
              @click="navigate($event, item.route)"
              ><IconOutlet v-if="item.icon" :icon="item.icon" aria-hidden="true" />{{
                ' ' + item.label + ' '
              }}</a
            ><a
              v-else-if="item.url"
              class="neu-breadcrumb__link"
              :href="safeUrl(item.url)"
              target="_blank"
              rel="noopener noreferrer"
              ><IconOutlet v-if="item.icon" :icon="item.icon" aria-hidden="true" />{{
                ' ' + item.label + ' '
              }}</a
            ><span v-else class="neu-breadcrumb__link"
              ><IconOutlet v-if="item.icon" :icon="item.icon" aria-hidden="true" />{{
                ' ' + item.label + ' '
              }}</span
            ><span class="neu-breadcrumb__separator" aria-hidden="true">{{ separator }}</span></template
          ><span v-else class="neu-breadcrumb__current" aria-current="page"
            ><IconOutlet v-if="item.icon" :icon="item.icon" aria-hidden="true" />{{
              ' ' + item.label + ' '
            }}</span
          ></li
        ></ol
      ></nav
    ></neu-breadcrumb
  >
</template>
<style lang="scss" src="./neu-breadcrumb.component.scss"></style>
