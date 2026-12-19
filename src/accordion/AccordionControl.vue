<script
  setup
  lang="ts"
  generic="K extends NeuAccordionKey = string, T extends NeuAccordionItem<K> = NeuAccordionItem<K>"
>
import { shallowRef, computed } from 'vue';
import { useNeuId } from '../internal/id';
import type { ObjectDirective } from 'vue';
import { sanitize } from '../internal/sanitize';
import type { NeuAccordionItem, NeuAccordionKey, NeuAccordionPanelToggle } from './types';
const props = withDefaults(
  defineProps<{
    items?: readonly T[];
    multiple?: boolean;
    bordered?: boolean;
    expandedKeys?: readonly K[] | undefined;
    initialExpandedKeys?: readonly K[];
  }>(),
  {
    items: () => [],
    multiple: false,
    bordered: true,
    expandedKeys: undefined,
    initialExpandedKeys: () => [],
  },
);
const dispatch = defineEmits<{
  expandedKeysChange: [readonly K[]];
  panelToggle: [NeuAccordionPanelToggle<K>];
}>();
// The server has already written sanitized content. Leave its nodes in place on hydration.
const vSanitizedHtml: ObjectDirective<HTMLElement, string> = {
  getSSRProps({ value }) {
    return { innerHTML: sanitize(value) };
  },
  beforeMount(el, { value }) {
    if (!el.hasChildNodes() && value) el.innerHTML = sanitize(value);
  },
  updated(el, { value, oldValue }) {
    if (value !== oldValue) el.innerHTML = sanitize(value);
  },
};
const _uid = useNeuId('neu-accordion-');
const NEGATIVE_ZERO_KEY = Symbol('neu-accordion-negative-zero');

function keyToken(key: NeuAccordionKey): NeuAccordionKey | symbol {
  return typeof key === 'number' && Object.is(key, -0) ? NEGATIVE_ZERO_KEY : key;
}

const headers = new Map<NeuAccordionKey | symbol, HTMLButtonElement>();
function setHeader(id: K, el: unknown) {
  if (el) headers.set(keyToken(id), el as HTMLButtonElement);
  else headers.delete(keyToken(id));
}
let controlMode: 'controlled' | 'uncontrolled' | null = null;
let modeWarningEmitted = false;
let uncontrolledKeys: readonly K[] = [];
const uncontrolledRevision = shallowRef(0);
const expandedTokens = computed(() => {
  uncontrolledRevision.value;
  return new Set(appliedExpandedKeys().map((key) => keyToken(key)));
});
const isExpanded = (id: K) => expandedTokens.value.has(keyToken(id));
const trackKey = (id: K) => keyToken(id);
const headerId = (id: K) => `${_uid}-button-${domKey(id)}`;
const panelId = (id: K) => `${_uid}-panel-${domKey(id)}`;
function toggle(id: K): void {
  const item = props.items.find((candidate) => Object.is(candidate.id, id));
  if (!item || item.disabled) return;
  const current = [...appliedExpandedKeys()];
  const currentIndex = current.findIndex((key) => Object.is(key, id));
  const willExpand = currentIndex < 0;

  if (!props.multiple) {
    current.length = 0;
  }

  if (willExpand) {
    current.push(id);
  } else {
    current.splice(currentIndex, 1);
  }

  const proposal = Object.freeze([...current]) as readonly K[];
  if (ensureControlMode() === 'uncontrolled') {
    uncontrolledKeys = proposal;
    uncontrolledRevision.value++;
  }
  dispatch('expandedKeysChange', proposal);
  dispatch('panelToggle', { id, expanded: willExpand });
}
function onHeaderKeydown(index: number, event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const enabled = props.items
    .map((item, itemIndex) => ({ item, itemIndex }))
    .filter(({ item }) => !item.disabled)
    .map(({ itemIndex }) => itemIndex);
  const current = enabled.indexOf(index);
  let target: number | undefined;
  if (event.key === 'ArrowDown') target = enabled[(current + 1 + enabled.length) % enabled.length];
  else if (event.key === 'ArrowUp') target = enabled[(current - 1 + enabled.length) % enabled.length];
  else if (event.key === 'Home') target = enabled[0];
  else if (event.key === 'End') target = enabled.at(-1);
  else return;
  if (target === undefined) return;
  event.preventDefault();
  headers.get(keyToken(props.items[target].id))?.focus();
}
function appliedExpandedKeys(): readonly K[] {
  const mode = ensureControlMode();
  return mode === 'controlled' ? (props.expandedKeys ?? []) : uncontrolledKeys;
}
function ensureControlMode(): 'controlled' | 'uncontrolled' {
  const requested = props.expandedKeys === undefined ? 'uncontrolled' : 'controlled';
  if (controlMode === null) {
    controlMode = requested;
    if (requested === 'uncontrolled') uncontrolledKeys = [...props.initialExpandedKeys];
  } else if (controlMode !== requested && !modeWarningEmitted) {
    modeWarningEmitted = true;
    if (import.meta.env.DEV)
      console.warn('NeuAccordion cannot switch between controlled and uncontrolled expansion.');
  }
  return controlMode;
}
function domKey(id: K): string {
  if (typeof id === 'number' && Object.is(id, -0)) return 'number-negative-zero';
  return `${typeof id}-${encodeURIComponent(String(id)).replaceAll('%', '-')}`;
}
defineExpose({ toggle, isExpanded, sanitize });
</script>
<template>
  <neu-accordion
    ><div class="neu-accordion" :class="{ 'neu-accordion--bordered': bordered }"
      ><template v-for="(item, index) in items" :key="trackKey(item.id)"
        ><div
          class="neu-accordion__item"
          :class="{
            'neu-accordion__item--expanded': isExpanded(item.id),
            'neu-accordion__item--disabled': item.disabled,
          }"
          ><button
            :ref="(el) => setHeader(item.id, el)"
            class="neu-accordion__header"
            type="button"
            :id="headerId(item.id)"
            :aria-expanded="isExpanded(item.id)"
            :aria-controls="panelId(item.id)"
            :disabled="item.disabled"
            @click="toggle(item.id)"
            @keydown="onHeaderKeydown(index, $event)"
            ><template v-if="$slots.header"
              ><slot
                name="header"
                v-bind="{ item, $implicit: item, expanded: isExpanded(item.id) }" /></template
            ><template v-else
              ><span class="neu-accordion__title">{{ item.title }}</span></template
            ><span class="neu-accordion__chevron" aria-hidden="true"
              ><svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <polyline points="6 9 12 15 18 9" /></svg></span></button
          ><div
            class="neu-accordion__panel"
            role="region"
            :id="panelId(item.id)"
            :aria-labelledby="headerId(item.id)"
            :aria-hidden="!isExpanded(item.id)"
            :inert="!isExpanded(item.id)"
            ><div class="neu-accordion__body"
              ><template v-if="$slots.body"
                ><slot
                  name="body"
                  v-bind="{ item, $implicit: item, expanded: isExpanded(item.id) }" /></template
              ><template v-else
                ><div
                  class="neu-accordion__html"
                  v-sanitized-html="item.content ?? ''" /></template></div></div></div></template></div
  ></neu-accordion>
</template>
<style lang="scss" src="./neu-accordion.component.scss"></style>
