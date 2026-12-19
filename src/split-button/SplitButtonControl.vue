<script setup lang="ts">
import { shallowRef, ref, computed, watch, getCurrentInstance, onMounted, onBeforeUnmount } from 'vue';
import { useNeuId, nextNeuId } from '../internal/id';
import { NeuRovingMenuController } from '../internal/neu-roving-menu-controller';
import { neuIconChevronDown as iconChevronDown } from '../internal/neu-semantic-icons';
import { neuStructuralIconPath as iconFallbackPath } from '../internal/neu-icon-fallbacks';
import IconOutlet from '../internal/IconOutlet.vue';
import ConnectedPanel from '../internal/ConnectedPanel.vue';
import type { NeuButtonSize, NeuButtonTone, NeuButtonVariant } from '../button/types';
import NeuButton from '../button/ButtonControl.vue';
import type { NeuSplitButtonAction } from './types';
const host = ref<HTMLElement>(),
  active = ref(-1);
const trigger = computed(() =>
  host.value?.querySelector<HTMLButtonElement>('.neu-split-button__chevron'),
);
const panelId = useNeuId('neu-split-menu-');
const app = getCurrentInstance()!.appContext.app;
let disposed = false,
  paneId = '';
const props = withDefaults(
  defineProps<{
    label?: string;
    tone?: NeuButtonTone;
    variant?: NeuButtonVariant;
    size?: NeuButtonSize;
    disabled?: boolean;
    loading?: boolean;
    actions?: NeuSplitButtonAction[];
    moreActionsAriaLabel?: string;
    actionsAriaLabel?: string;
  }>(),
  {
    label: '',
    tone: 'brand',
    variant: 'solid',
    size: 'md',
    disabled: false,
    loading: false,
    actions: () => [],
    moreActionsAriaLabel: 'More options',
    actionsAriaLabel: 'Actions',
  },
);
const dispatch = defineEmits<{
  opened: [];
  closed: [];
  primaryClick: [MouseEvent];
  actionClick: [NeuSplitButtonAction];
}>();
const menuController = new NeuRovingMenuController({ orientation: 'vertical' });
let focusLastOnAttach = false;
const _viewportMargin = 16;
let panelAttached = false;
function onPanelAttached(): void {
  if (disposed || panelAttached) return;
  panelAttached = true;
  dispatch('opened');
}
function onPanelDetached(): void {
  const wasAttached = panelAttached;
  panelAttached = false;
  if (disposed) return;
  closeDropdown();
  if (wasAttached) dispatch('closed');
}
const isOpen = shallowRef(false);
const isDisabled = computed(() => props.disabled || props.loading);
function toggleDropdown(event: MouseEvent): void {
  event.stopPropagation();
  if (isOpen.value) {
    closeDropdown();
  } else {
    openDropdown(false);
  }
}
function closeDropdown(): void {
  if (!isOpen.value) return;
  isOpen.value = false;
  queueMicrotask(() => {
    if (!disposed) trigger.value?.focus({ preventScroll: true });
  });
}
function onTriggerKeydown(event: KeyboardEvent): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  openDropdown(event.key === 'ArrowUp');
}
function onOverlayAttach(): void {
  queueMicrotask(() => {
    if (disposed) return;
    reconcileActions();
    if (focusLastOnAttach) menuController.setActiveIndex(lastEligibleIndex());
    focusActiveAction();
    focusLastOnAttach = false;
  });
}
function onOverlayKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeDropdown();
  }
}
function tabIndexFor(index: number): 0 | -1 {
  reconcileActions();
  return active.value === index ? 0 : -1;
}
function setActiveIndex(index: number): void {
  reconcileActions();
  active.value = menuController.setActiveIndex(index);
}
function onActionKeydown(action: NeuSplitButtonAction, index: number, event: KeyboardEvent): void {
  reconcileActions();
  active.value = menuController.setActiveIndex(index);
  const result = menuController.handleKey(event);
  active.value = menuController.index;
  if (!result.handled) return;
  if (result.activate) {
    onActionClick(action);
    return;
  }
  focusActiveAction();
}
function onDocumentClick(event: MouseEvent): void {
  const target = event.target as Element | null;
  const isInsidePanel = !!target?.closest('.neu-split-button__dropdown');
  if (!host.value!.contains(event.target as Node) && !isInsidePanel) {
    closeDropdown();
  }
}
function onPrimaryClick(event: MouseEvent): void {
  if (isDisabled.value) return;
  dispatch('primaryClick', event);
}
function onActionClick(action: NeuSplitButtonAction): void {
  if (action.disabled) return;
  closeDropdown();
  dispatch('actionClick', action);
}
function openDropdown(focusLast: boolean): void {
  if (isDisabled.value || isOpen.value) return;
  focusLastOnAttach = focusLast;
  paneId ||= nextNeuId(app, 'cdk-overlay-');
  isOpen.value = true;
}
function reconcileActions(): void {
  active.value = menuController.setItems(
    props.actions.map((action) => ({
      key: action.id,
      label: action.label,
      disabled: action.disabled,
    })),
  );
}
function lastEligibleIndex(): number {
  for (let index = props.actions.length - 1; index >= 0; index -= 1) {
    if (!props.actions[index]?.disabled) return index;
  }
  return -1;
}
function focusActiveAction(): void {
  document
    .getElementById(panelId)
    ?.querySelector<HTMLElement>(`[data-neu-split-menu-index="${menuController.index}"]`)
    ?.focus({ preventScroll: true });
}
watch(
  isOpen,
  (visible) => {
    if (!visible) onPanelDetached();
  },
  { flush: 'post' },
);
onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => {
  disposed = true;
  document.removeEventListener('click', onDocumentClick);
});
defineExpose({
  isOpen,
  isDisabled,
  toggleDropdown,
  closeDropdown,
  onTriggerKeydown,
  onOverlayAttach,
  onOverlayKeydown,
  tabIndexFor,
  setActiveIndex,
  onActionKeydown,
  onDocumentClick,
  onPrimaryClick,
  onActionClick,
});
</script>
<template>
  <neu-split-button ref="host" class="neu-split-button-host" @keydown.esc="closeDropdown"
    ><div class="neu-split-button" :class="{ 'neu-split-button--disabled': isDisabled }"
      ><NeuButton
        class="neu-split-button__main"
        type="button"
        :tone="tone"
        :variant="variant"
        :size="size"
        :disabled="disabled"
        :loading="loading"
        @neuClick="onPrimaryClick($event)"
        >{{ ' ' }}{{ label }}{{ ' ' }}</NeuButton
      ><span class="neu-split-button__divider" aria-hidden="true" /><NeuButton
        cdkoverlayorigin=""
        class="neu-split-button__chevron"
        type="button"
        :tone="tone"
        :variant="variant"
        :size="size"
        :disabled="isDisabled"
        :iconOnly="true"
        :ariaLabel="moreActionsAriaLabel"
        :aria-haspopup="'menu'"
        :aria-expanded="isOpen"
        :aria-controls="panelId"
        @neuClick="toggleDropdown($event)"
        @keydown="onTriggerKeydown($event)"
        ><IconOutlet
          aria-hidden="true"
          :icon="iconChevronDown"
          :fallbackPath="iconFallbackPath(iconChevronDown)" /></NeuButton
      ><ConnectedPanel
        v-if="isOpen"
        :origin="trigger!"
        :pane-id="paneId"
        :margin="_viewportMargin"
        :gap="6"
        @outside="closeDropdown"
        @attached="
          onOverlayAttach();
          onPanelAttached();
        "
        @keydown="onOverlayKeydown"
        ><div
          class="neu-split-button__dropdown"
          role="menu"
          :id="panelId"
          :aria-label="actionsAriaLabel"
          @click="$event.stopPropagation()"
          ><template v-for="(action, index) in actions" :key="action.id"
            ><template v-if="action.divider"
              ><div
                class="neu-split-button__dropdown-sep"
                role="separator"
                aria-hidden="true" /></template
            ><button
              class="neu-split-button__dropdown-item"
              type="button"
              role="menuitem"
              :disabled="action.disabled || undefined"
              :aria-disabled="action.disabled ? 'true' : undefined"
              :tabindex="tabIndexFor(index)"
              :data-neu-split-menu-index="index"
              :class="{ 'neu-split-button__dropdown-item--disabled': action.disabled }"
              @focus="setActiveIndex(index)"
              @keydown="onActionKeydown(action, index, $event)"
              @click="onActionClick(action)"
              ><template v-if="$slots.item"
                ><slot name="item" v-bind="{ item: action, $implicit: action }" /></template
              ><template v-else
                ><template v-if="action.icon"
                  ><IconOutlet
                    aria-hidden="true"
                    :icon="action.icon"
                    :fallbackPath="iconFallbackPath(action.icon)" /></template
                >{{ ' ' }}{{ action.label }}{{ ' ' }}</template
              ></button
            ></template
          ></div
        ></ConnectedPanel
      ></div
    ></neu-split-button
  >
</template>
