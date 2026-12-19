<script setup lang="ts">
import type {
  NeuMegaMenuItem,
  NeuMegaMenuItemTemplateContext,
  NeuMegaMenuLeaf,
  NeuMegaMenuOrientation,
} from './types';
import { useNavigation } from '../internal/navigation';
import { safeUrl } from '../internal/url';
import DefaultItem from './DefaultItem.vue';
import type { NeuTextDirection } from '../internal/neu-roving-menu-controller';
const { href, navigate } = useNavigation();
defineProps<{
  root: Extract<NeuMegaMenuItem, { kind: 'panel' }>;
  direction: NeuTextDirection;
  scrollHeight: string;
  disabled: boolean;
  panelId: (key: string) => string;
  invalidLeaf: (a: string, b: string, c: string, d: string) => boolean;
  activate: (item: NeuMegaMenuLeaf, event: MouseEvent) => void;
  templateContext: (item: NeuMegaMenuLeaf, index: number, level: 3) => NeuMegaMenuItemTemplateContext;
}>();
</script>
<template>
  <div
    class="neu-mega-menu__panel"
    role="region"
    :id="panelId(root.key)"
    :aria-label="root.label"
    :dir="direction"
    :style="{ 'max-height': scrollHeight }"
    ><div class="neu-mega-menu__grid"
      ><template v-for="(column, $index) in root.panel.columns" :key="column.key + ':' + $index"
        ><div class="neu-mega-menu__column"
          ><template v-for="(group, $index) in column.groups" :key="group.key + ':' + $index"
            ><section class="neu-mega-menu__group"
              ><template v-if="group.label"
                ><h2 class="neu-mega-menu__group-heading">{{ group.label }}</h2></template
              ><ul class="neu-mega-menu__group-list"
                ><template v-for="(leaf, leafIndex) in group.items" :key="leaf.key + ':' + leafIndex"
                  ><template v-if="leaf.visible !== false"
                    ><li class="neu-mega-menu__item"
                      ><template
                        v-if="
                          leaf.kind === 'link' &&
                          !disabled &&
                          !leaf.disabled &&
                          !invalidLeaf(root.key, column.key, group.key, leaf.key)
                        "
                        ><template v-if="leaf.routerLink != null"
                          ><a
                            class="neu-mega-menu__item-action"
                            :href="href(leaf.routerLink)"
                            :title="leaf.tooltip ?? undefined"
                            :aria-current="leaf.active ? 'page' : undefined"
                            :class="{ 'neu-mega-menu__item-action--active': leaf.active }"
                            @click="
                              activate(leaf, $event);
                              navigate($event, leaf.routerLink!);
                            "
                            ><slot name="item" v-bind="templateContext(leaf, leafIndex, 3)"
                              ><DefaultItem :item="leaf" /></slot></a></template
                        ><template v-else
                          ><a
                            class="neu-mega-menu__item-action"
                            :href="safeUrl(leaf.url!)"
                            :target="String(leaf.target)"
                            :rel="String(leaf.rel)"
                            :title="leaf.tooltip ?? undefined"
                            :aria-current="leaf.active ? 'page' : undefined"
                            :class="{ 'neu-mega-menu__item-action--active': leaf.active }"
                            @click="activate(leaf, $event)"
                            ><slot name="item" v-bind="templateContext(leaf, leafIndex, 3)"
                              ><DefaultItem :item="leaf" /></slot></a></template></template
                      ><template
                        v-else-if="
                          leaf.kind === 'command' &&
                          !invalidLeaf(root.key, column.key, group.key, leaf.key)
                        "
                        ><button
                          class="neu-mega-menu__item-action"
                          type="button"
                          :disabled="disabled || leaf.disabled"
                          :title="leaf.tooltip ?? undefined"
                          @click="activate(leaf, $event)"
                          ><slot name="item" v-bind="templateContext(leaf, leafIndex, 3)"
                            ><DefaultItem :item="leaf" /></slot></button></template
                      ><template v-else
                        ><span
                          class="neu-mega-menu__item-action neu-mega-menu__item-action--disabled"
                          aria-disabled="true"
                          ><slot name="item" v-bind="templateContext(leaf, leafIndex, 3)"
                            ><DefaultItem
                              :item="
                                leaf
                              " /></slot></span></template></li></template></template></ul></section></template></div></template></div
  ></div>
</template>
