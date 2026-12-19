<script setup lang="ts">
import { computed, ref } from 'vue';
const props = withDefaults(
  defineProps<{
    tabs?: readonly NeuTab[];
    activeId?: NeuTabKey | null;
    initialActiveId?: NeuTabKey | null;
    flush?: boolean;
    ariaLabel?: string;
  }>(),
  { initialActiveId: null, ariaLabel: 'Content tabs' },
);
import { provide } from 'vue';
import { useNeuId } from '../internal/id';
import { tabsKey, type NeuTabKey, type NeuTab } from './types';
const uid = useNeuId('neu-tabs-');
const host = ref<HTMLElement>();
const controlled = props.activeId !== undefined;
const uncontrolledActiveId = ref(props.initialActiveId);
const focusedId = ref<NeuTabKey | null>(null);
const isDraggingNav = ref(false);
const emit = defineEmits<{ activeIdChange: [NeuTabKey | null] }>();
let dragPointerId: number | null = null,
  dragStartX = 0,
  dragStartScrollLeft = 0,
  suppressNextClick = false;
const activeTabId = computed(() =>
  controlled
    ? (props.activeId ?? null)
    : (uncontrolledActiveId.value ?? props.tabs?.find((t) => !t.disabled)?.id ?? null),
);
function isTabActive(id: NeuTabKey): boolean {
  const active = activeTabId.value;
  return (
    active !== null &&
    Object.is(active, id) &&
    (props.tabs ?? []).some((tab) => Object.is(tab.id, id) && !tab.disabled)
  );
}

function tabButtonId(id: NeuTabKey): string {
  return `${uid}-tab-${domKey(id)}`;
}

function tabPanelId(id: NeuTabKey): string {
  return `${uid}-panel-${domKey(id)}`;
}

function tabIndex(id: NeuTabKey): 0 | -1 {
  const tab = findTab(id);
  if (!tab || tab.disabled) return -1;
  const focused = focusedId.value;
  if (focused !== null && isEnabled(focused)) return Object.is(focused, id) ? 0 : -1;
  const active = activeTabId.value;
  if (active !== null && isEnabled(active)) return Object.is(active, id) ? 0 : -1;
  return Object.is((props.tabs ?? []).find((candidate) => !candidate.disabled)?.id, id) ? 0 : -1;
}

function handleTabClick(event: Event, tab: NeuTab): void {
  if (suppressNextClick) {
    event.preventDefault();
    event.stopPropagation();
    suppressNextClick = false;
    return;
  }
  selectTab(tab);
}

function selectTab(tab: NeuTab): void {
  if (tab.disabled) return;
  const proposal = tab.id;
  if (!controlled) {
    uncontrolledActiveId.value = proposal;
  }
  focusedId.value = proposal;
  emit('activeIdChange', proposal);
}

function onTabFocus(id: NeuTabKey): void {
  if (isEnabled(id)) focusedId.value = id;
}

function onTabKeydown(event: KeyboardEvent, id: NeuTabKey): void {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  suppressNextClick = false;
  const enabled = (props.tabs ?? [])
    .map((tab, index) => ({ tab, index }))
    .filter(({ tab }) => !tab.disabled);
  if (!enabled.length) return;
  const currentIndex = enabled.findIndex(({ tab }) => Object.is(tab.id, id));
  const current = currentIndex < 0 ? 0 : currentIndex;
  let target: (typeof enabled)[number] | undefined;
  if (event.key === 'Home') target = enabled[0];
  else if (event.key === 'End') target = enabled.at(-1);
  else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    const forward = event.key === 'ArrowRight' ? !isRtl() : isRtl();
    const offset = forward ? 1 : -1;
    target = enabled[(current + offset + enabled.length) % enabled.length];
  } else return;
  if (!target) return;
  event.preventDefault();
  focusedId.value = target.tab.id;
  const button =
    host.value?.querySelectorAll<HTMLButtonElement>('.neu-tabs__nav > button')[target.index];
  button?.focus();
  if (button) revealWithinStrip(button);
}

function startNavDrag(event: PointerEvent): void {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  // Suppression belongs to the completed drag, never to a new user gesture.
  suppressNextClick = false;
  const target = event.target as HTMLElement | null;
  if (!target?.closest('.neu-tabs__nav') || target.closest('.neu-tabs__tab')) return;
  const nav = event.currentTarget as HTMLElement;
  dragPointerId = event.pointerId;
  dragStartX = event.clientX;
  dragStartScrollLeft = nav.scrollLeft;
  isDraggingNav.value = false;
  nav.setPointerCapture(event.pointerId);
}

function moveNavDrag(event: PointerEvent): void {
  if (dragPointerId !== event.pointerId) return;
  const nav = event.currentTarget as HTMLElement;
  const deltaX = event.clientX - dragStartX;
  if (!isDraggingNav.value && Math.abs(deltaX) > 6) {
    isDraggingNav.value = true;
    suppressNextClick = true;
  }
  if (!isDraggingNav.value) return;
  nav.scrollLeft = dragStartScrollLeft - deltaX;
  event.preventDefault();
}

function endNavDrag(event: PointerEvent): void {
  if (dragPointerId !== event.pointerId) return;
  if (event.type === 'pointercancel') suppressNextClick = false;
  const nav = event.currentTarget as HTMLElement;
  if (nav.hasPointerCapture(event.pointerId)) nav.releasePointerCapture(event.pointerId);
  dragPointerId = null;
  isDraggingNav.value = false;
}
function findTab(id: NeuTabKey): NeuTab | undefined {
  return (props.tabs ?? []).find((tab) => Object.is(tab.id, id));
}

function isEnabled(id: NeuTabKey): boolean {
  const tab = findTab(id);
  return Boolean(tab && !tab.disabled);
}

function isRtl(): boolean {
  const element = host.value!;
  return (
    (element.closest('[dir]')?.getAttribute('dir') ?? element.ownerDocument.documentElement.dir) ===
    'rtl'
  );
}

function revealWithinStrip(button: HTMLElement): void {
  const nav = button.closest('.neu-tabs__nav') as HTMLElement | null;
  if (!nav || typeof nav.getBoundingClientRect !== 'function') return;
  const bounds = nav.getBoundingClientRect();
  const tabBounds = button.getBoundingClientRect();
  if (tabBounds.left < bounds.left) nav.scrollLeft += tabBounds.left - bounds.left;
  else if (tabBounds.right > bounds.right) nav.scrollLeft += tabBounds.right - bounds.right;
}

function domKey(id: NeuTabKey): string {
  if (typeof id === 'number' && Object.is(id, -0)) return 'number-negative-zero';
  const exactCodePoints = Array.from(String(id), (character) =>
    character.codePointAt(0)!.toString(16),
  ).join('-');
  return `${typeof id}-${exactCodePoints || 'empty'}`;
}
provide(tabsKey, { isTabActive, tabButtonId, tabPanelId });
defineExpose({ activeTabId, isTabActive, tabButtonId, tabPanelId, tabIndex, selectTab });
</script>
<template>
  <neu-tabs ref="host"
    ><div class="neu-tabs" :class="{ 'neu-tabs--flush': flush }"
      ><div
        class="neu-tabs__nav"
        role="tablist"
        :aria-label="ariaLabel"
        :class="{ 'neu-tabs__nav--dragging': isDraggingNav }"
        @pointerdown="startNavDrag"
        @pointermove="moveNavDrag"
        @pointerup="endNavDrag"
        @pointercancel="endNavDrag"
        ><button
          v-for="tab in tabs"
          :key="domKey(tab.id)"
          class="neu-tabs__tab"
          :class="{
            'neu-tabs__tab--active': isTabActive(tab.id),
            'neu-tabs__tab--disabled': tab.disabled,
          }"
          role="tab"
          type="button"
          :id="tabButtonId(tab.id)"
          :aria-selected="isTabActive(tab.id)"
          :aria-controls="tabPanelId(tab.id)"
          :tabindex="tabIndex(tab.id)"
          :disabled="tab.disabled"
          @click="handleTabClick($event, tab)"
          @focus="onTabFocus(tab.id)"
          @keydown="onTabKeydown($event, tab.id)"
          ><slot name="label" :tab="tab" :active="isTabActive(tab.id)">{{ ' ' + tab.label + ' ' }}</slot
          ><span v-if="tab.badge" class="neu-tabs__tab-badge">{{ tab.badge }}</span></button
        ></div
      ><div class="neu-tabs__panels"><slot /></div></div
  ></neu-tabs>
</template>
<style lang="scss" src="./neu-tabs.component.scss"></style>
