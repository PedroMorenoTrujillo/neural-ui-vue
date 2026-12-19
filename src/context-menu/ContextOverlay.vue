<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { NeuRovingMenuController } from '../internal/neu-roving-menu-controller';
import type { NeuContextMenuItem } from './types';
const props = defineProps<{ items: NeuContextMenuItem[]; x: number; y: number; paneId: string }>();
const emit = defineEmits<{ select: [NeuContextMenuItem]; escape: []; outside: [MouseEvent] }>();
const box = ref<HTMLElement>(),
  pane = ref<HTMLElement>(),
  host = ref<HTMLElement>();
const controller = new NeuRovingMenuController({ orientation: 'vertical' });
const index = ref(-1);
function reconcile() {
  controller.setItems(props.items.map(({ key, label, disabled }) => ({ key, label, disabled })));
  index.value = controller.index;
}
function activate(i: number) {
  reconcile();
  controller.setActiveIndex(i);
  index.value = controller.index;
}
function focusActive() {
  (
    host.value?.querySelector<HTMLElement>('[data-neu-context-menu-index="' + index.value + '"]') ??
    host.value
  )?.focus({ preventScroll: true });
}
function select(item: NeuContextMenuItem) {
  if (!item.disabled) emit('select', item);
}
function key(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    emit('escape');
    return;
  }
  const i = Number(
    (event.target as HTMLElement).closest<HTMLElement>('[data-neu-context-menu-index]')?.dataset
      .neuContextMenuIndex,
  );
  if (!Number.isInteger(i)) return;
  activate(i);
  const result = controller.handleKey(event);
  if (!result.handled) return;
  event.stopPropagation();
  if (result.activate) {
    select(props.items[i]);
    return;
  }
  index.value = controller.index;
  focusActive();
}
function place() {
  const el = pane.value;
  if (!el) return;
  const { width, height } = el.getBoundingClientRect();
  const left = Math.max(8, Math.min(props.x, innerWidth - width - 8)),
    top = Math.max(8, Math.min(props.y, innerHeight - height - 8));
  Object.assign(el.style, { marginLeft: left + 'px', marginTop: top + 'px' });
}
reconcile();
let frame: number;
onMounted(() => {
  box.value?.showPopover?.();
  place();
  focusActive();
  frame = requestAnimationFrame(place);
});
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>
<template>
  <Teleport to="body"
    ><div class="cdk-overlay-container"
      ><div
        ref="box"
        class="cdk-overlay-popover cdk-global-overlay-wrapper"
        dir="ltr"
        popover="manual"
        style="justify-content: flex-start; align-items: flex-start"
        ><div
          class="cdk-overlay-backdrop neu-context-menu-backdrop cdk-overlay-backdrop-showing"
          @click="emit('outside', $event)"
        /><div :id="paneId" ref="pane" class="cdk-overlay-pane" style="position: static"
          ><neu-context-menu-overlay
            ref="host"
            class="neu-context-menu"
            role="menu"
            tabindex="-1"
            @keydown="key"
          >
            <template v-for="(item, i) of items" :key="item.key"
              ><hr
                v-if="item.separator && i"
                class="neu-context-menu__separator"
                role="separator"
              /><button
                type="button"
                role="menuitem"
                class="neu-context-menu__item"
                :class="{
                  'neu-context-menu__item--danger': item.tone === 'danger',
                  'neu-context-menu__item--disabled': item.disabled,
                }"
                :disabled="item.disabled ?? false"
                :aria-disabled="item.disabled ?? false"
                :tabindex="index === i ? 0 : -1"
                :data-neu-context-menu-index="i"
                @focus="activate(i)"
                @keydown="key"
                @click="select(item)"
                ><slot :$implicit="item"
                  ><span v-if="item.icon" class="neu-context-menu__icon" aria-hidden="true">{{
                    item.icon
                  }}</span
                  >{{ ' ' + item.label + ' ' }}</slot
                ></button
              ></template
            >
          </neu-context-menu-overlay></div
        ></div
      ></div
    ></Teleport
  >
</template>
<style lang="scss" src="./neu-context-menu.component.scss"></style>
