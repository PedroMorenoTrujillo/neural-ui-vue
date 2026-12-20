<script setup lang="ts">
import { computed, ref, nextTick, watch } from 'vue';
import type { ObjectDirective } from 'vue';
const vExpanded: ObjectDirective<SVGSVGElement, boolean> = {
  getSSRProps: (binding) => (binding.value ? { class: 'expanded' } : {}),
  mounted: (el, binding) => {
    el.classList.toggle('expanded', binding.value);
  },
  updated: (el, binding) => {
    el.classList.toggle('expanded', binding.value);
  },
};
import NeuButton from '../../../button/ButtonControl.vue';
import NeuSelect from '../../../select/SelectControl.vue';
import NeuNumberInput from '../../../number-input/NumberInputControl.vue';
import NeuInput from '../../../input/InputControl.vue';
import { tableMessage } from '../semantics/neu-table-labels';
import type {
  NeuTableMessage,
  NeuTableLabels,
  NeuTablePaginatorContext,
  NeuTablePaginationOptions,
} from '../../public/neu-table.types';
import type { FilterControls } from './useColumnFilters';
import { getCurrentInstance } from 'vue';
import { nextNeuId } from '../../../internal/id';
import FilterPanel from './FilterPanel.vue';
const app = getCurrentInstance()!.appContext.app;
const paneId = computed(() => nextNeuId(app, 'cdk-overlay-'));
const origin = ref<HTMLElement>();
const ruleControl = ref<{ restoreValue: (value: string) => void }>();
function changeRule(value: string | null) {
  const filter = props.filter;
  if (!filter) return;
  if (value !== null) filter.setRule(value);
  ruleControl.value?.restoreValue(filter.rule);
}
const field = ref<InstanceType<typeof NeuInput>>();
function filterValue(value: string) {
  const input = field.value?.$el.querySelector('input');
  if (input) {
    input.value = value;
    props.filter?.setValue(value, input);
  }
}
import IconOutlet from '../../../internal/IconOutlet.vue';
import { neuStructuralIconPath } from '../../../internal/neu-icon-fallbacks';
const props = defineProps<{
  edit?: {
    active: boolean;
    disabled: boolean;
    pending: boolean;
    label: string;
    begin: (event: Event) => void;
    commit: () => void;
    cancel: () => void;
  };
  filter?: FilterControls;
  column?: {
    id: string;
    name: string;
    options: import('../../public/neu-table.types').NeuTableColumnOptions;
    move: (delta: 1 | -1) => void;
    pin: () => void;
    hide: () => void;
    preview: (w: number) => void;
    resize: (w: number) => void;
    finish: (commit: boolean) => void;
    filtered: boolean;
    open: boolean;
    enabled: boolean;
    filter: FilterControls;
    show: (event: MouseEvent) => void;
  };
  toggle?: {
    content?: string;
    expanded: boolean;
    label?: string;
    controls?: string;
    activate: (e: Event) => void;
  };
  state?: NeuTablePaginatorContext;
  options?: NeuTablePaginationOptions;
  report?: string;
  search?: string;
  immediate?: boolean;
  messages?: NeuTableLabels['messages'];
}>();
const emit = defineEmits<{ search: [string] }>();
const text = (key: NeuTableMessage, column = '') => tableMessage(props.messages, key, { column });
const pageButtons = computed<{ page: number; key: symbol }[]>((oldButtons = []) => {
  const state = props.state;
  if (!state) return [];
  const count = state.pageCount === null ? 1 : Math.max(1, state.pageCount);
  const start = state.pageCount === null ? state.page : Math.max(0, Math.min(state.page - 2, count - 5));
  const length = Math.min(5, count);
  return Array.from({ length }, (_, i) => {
    const page = start + i;
    const old =
      length === 1 && oldButtons.length === 1 ? oldButtons[0] : oldButtons.find((b) => b.page === page);
    return { page, key: old?.key ?? Symbol() };
  });
});
const sizes = computed(() => {
  const s = props.state;
  return !s
    ? []
    : s.pageSizeOptions.includes(s.pageSize)
      ? s.pageSizeOptions
      : [s.pageSize, ...s.pageSizeOptions];
});
const disabledSize = (size: number) => !props.state?.pageSizeOptions.includes(size);
const pageSizeControl = ref<{ restoreValue: (size: number) => void }>();
function changeSize(value: number | null) {
  const s = props.state;
  if (!s) return;
  if (value !== null) s.changePageSize(value);
  pageSizeControl.value?.restoreValue(s.pageSize);
}
const pageJumpFormat = { locale: 'en-US', maximumFractionDigits: 0, useGrouping: false };
function jump(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return;
  const page = Number(event.target.value);
  if (Number.isSafeInteger(page) && page >= 1) props.state?.changePage(page - 1);
}
const form = ref<HTMLFormElement>();
const draft = ref<string | null>(null);
// The control restores its previous committed state on submit. A changed
// parent binding then updates the model independently of the live field.
const displayed = ref(props.search ?? '');
watch(
  () => draft.value ?? props.search,
  (v) => {
    displayed.value = v ?? '';
  },
);
function restore() {
  displayed.value = props.search ?? '';
  const input = form.value?.querySelector('input');
  if (input) input.value = props.search ?? '';
}
function searchValue(value: string) {
  if (!props.immediate) {
    draft.value = value;
    return;
  }
  draft.value = null;
  emit('search', value);
  nextTick(() => {
    if (props.immediate && draft.value === null) restore();
  });
}
function finish(action: 'commit' | 'clear' | 'cancel') {
  const value = draft.value ?? props.search ?? '';
  draft.value = null;
  if (action !== 'cancel') emit('search', action === 'clear' ? '' : value);
  restore();
}
import { onBeforeUnmount } from 'vue';
type Controls = NonNullable<typeof props.column>;
let gesture: { controls: Controls; start: number; width: number; direction: number } | null = null;
const direction = (el: HTMLElement) => (el.closest('[dir="rtl"]') !== null ? -1 : 1);
function start(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement,
    w = el.closest('th')?.getBoundingClientRect().width;
  if (!props.column || w === undefined) return;
  el.setPointerCapture?.(e.pointerId);
  gesture = { controls: props.column, start: e.clientX, width: w, direction: direction(el) };
}
function move(e: PointerEvent) {
  if (gesture) gesture.controls.preview(gesture.width + (e.clientX - gesture.start) * gesture.direction);
}
function finishResize(commit: boolean) {
  const g = gesture;
  gesture = null;
  g?.controls.finish(commit);
}
function resize(e: KeyboardEvent, step: number) {
  e.preventDefault();
  const el = e.currentTarget as HTMLElement,
    w = el.closest('th')?.getBoundingClientRect().width;
  if (w !== undefined) props.column?.resize(w + step * direction(el) * 10);
}
onBeforeUnmount(() => finishResize(false));
</script>
<template>
  <neu-table-query-controls v-bind="state ? { class: 'pagination' } : {}">
    <span
      v-if="column"
      ref="origin"
      class="neu-table2__column-actions"
      cdkoverlayorigin=""
      data-neu-selection-stop=""
    >
      <NeuButton
        v-if="column.enabled"
        variant="ghost"
        size="sm"
        class="neu-table2__filter-trigger"
        v-bind="{ '^size': 'sm', '^variant': 'ghost' }"
        :tone="column.filtered ? 'brand' : 'neutral'"
        type="button"
        aria-haspopup="dialog"
        :aria-expanded="column.open"
        :aria-pressed="column.filtered"
        :aria-label="text('filterColumn', column.name)"
        @click="column.show($event)"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M4 5h16l-6 7v6l-4 2v-8Z" />
        </svg>
      </NeuButton>
      <template v-if="column.options.reorderable"
        ><button
          type="button"
          :data-layout-focus="'move:' + column.id + ':-1'"
          :aria-label="text('moveLeft', column.name)"
          @click="column.move(-1)"
          >{{ ' ← ' }}</button
        ><button
          type="button"
          :data-layout-focus="'move:' + column.id + ':1'"
          :aria-label="text('moveRight', column.name)"
          @click="column.move(1)"
          >{{ ' → ' }}</button
        ></template
      >
      <button
        v-if="column.options.pinnable"
        type="button"
        :aria-label="text('pinColumn', column.name)"
        @click="column.pin()"
        >{{ ' ' + text('pin') + ' ' }}</button
      >
      <button
        v-if="column.options.hideable"
        type="button"
        :aria-label="text('hideColumn', column.name)"
        @click="column.hide()"
        >{{ ' ' + text('hide') + ' ' }}</button
      ></span
    >
    <FilterPanel v-if="column?.open" :origin="origin!" :id="paneId" @cancel="column.filter.cancel()">
      <form
        class="neu-table2__filter-menu"
        role="dialog"
        tabindex="-1"
        cdktrapfocus=""
        :aria-label="text('filterColumn', column.name)"
        :data-filter-editor="column.id"
        @submit.prevent="!$slots.default && column.filter.apply($event)"
      >
        <slot><QueryControls :filter="column.filter" :messages="messages" /></slot>
      </form> </FilterPanel
    ><button
      v-if="column?.options.resizable"
      type="button"
      class="neu-table2__resize-handle"
      :aria-label="text('resizeColumn', column.name)"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="finishResize(true)"
      @pointercancel="finishResize(false)"
      @keydown.left="resize($event, -1)"
      @keydown.right="resize($event, 1)"
      @keydown.esc="finishResize(false)"
      ><span aria-hidden="true">↔</span></button
    >
    <template v-if="filter">
      <NeuSelect
        ref="ruleControl"
        size="sm"
        mode="single"
        v-bind="{ '^size': 'sm', '^mode': 'single' }"
        :label="filter.menu ? text('rule') : text('filterRule', filter.column)"
        :floating-label="true"
        :aria-label="text('filterRule', filter.column)"
        :options="filter.rules"
        :option-label="(rule) => text(rule)"
        :value="filter.rule"
        @update:value="changeRule"
      />
      <NeuInput
        v-if="filter.needsValue"
        ref="field"
        :label="text('filterValue', filter.column)"
        :floating-label="true"
        size="sm"
        v-bind="{ '^size': 'sm' }"
        :value="filter.value"
        @update:value="filterValue"
        @keydown.enter="filter.apply($event)"
      />
      <div v-if="filter.menu" class="neu-table2__filter-actions">
        <NeuButton
          size="sm"
          type="submit"
          v-bind="{ '^size': 'sm' }"
          :aria-label="text('applyColumnFilter', filter.column)"
          >{{ text('apply') }}</NeuButton
        >
        <NeuButton
          size="sm"
          type="button"
          variant="outline"
          v-bind="{ '^size': 'sm', '^variant': 'outline' }"
          :aria-label="text('clearColumnFilter', filter.column)"
          @click="filter.clear()"
          >{{ ' ' + text('clear') + ' ' }}</NeuButton
        >
        <NeuButton
          size="sm"
          type="button"
          variant="ghost"
          v-bind="{ '^size': 'sm', '^variant': 'ghost' }"
          :aria-label="text('cancelFilter')"
          @click="filter.cancel()"
          >{{ text('cancel') }}</NeuButton
        >
      </div>
      <template v-else>
        <NeuButton
          v-if="filter.explicit"
          size="sm"
          type="button"
          v-bind="{ '^size': 'sm' }"
          @click="filter.apply()"
          >{{ text('apply') }}</NeuButton
        >
        <NeuButton
          v-if="filter.canClear"
          size="sm"
          type="button"
          variant="outline"
          v-bind="{ '^size': 'sm', '^variant': 'outline' }"
          :aria-label="text('clearColumnFilter', filter.column)"
          @click="filter.clear()"
          >{{ ' ' + text('clear') + ' ' }}</NeuButton
        >
      </template></template
    >
    <NeuButton
      v-if="toggle"
      size="sm"
      tone="neutral"
      variant="ghost"
      v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost', 'data-neu-selection-stop': '' }"
      class="neu-table2__disclosure"
      :aria-label="toggle.label"
      :aria-expanded="toggle.expanded"
      :aria-controls="toggle.controls"
      @click="toggle.activate($event)"
      ><svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        v-expanded="toggle.expanded"
      >
        <path d="m9 5 7 7-7 7" /></svg
      ><slot
        ><template v-if="toggle.content">{{ ' ' + toggle.content + ' ' }}</template></slot
      ></NeuButton
    >
    <form
      v-if="search !== undefined"
      ref="form"
      class="neu-table2__search"
      role="search"
      @submit.prevent="finish('commit')"
    >
      <NeuInput
        type="search"
        :label="text('searchTable')"
        :floating-label="true"
        size="sm"
        v-bind="{ '^type': 'search', '^size': 'sm' }"
        :value="displayed"
        @focusin="draft = search"
        @update:value="searchValue"
        @keydown.esc.prevent="finish('cancel')"
      />
      <NeuButton v-if="!immediate" size="sm" v-bind="{ '^size': 'sm' }" type="submit">{{
        text('search')
      }}</NeuButton>
      <NeuButton
        size="sm"
        variant="outline"
        v-bind="{ '^size': 'sm', '^variant': 'outline' }"
        :aria-label="text('clearSearch')"
        @click="finish('clear')"
        >{{ ' ' + text('clear') + ' ' }}</NeuButton
      >
    </form>
    <template v-if="state">
      <NeuButton
        variant="ghost"
        size="sm"
        v-bind="{ '^variant': 'ghost', '^size': 'sm' }"
        class="neu-table2__page-control"
        :aria-label="text('firstPage')"
        :disabled="!state.canFirst"
        @click="state.changePage(0)"
        ><svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M7 5v14m10-14-7 7 7 7" /></svg></NeuButton
      ><NeuButton
        variant="ghost"
        size="sm"
        v-bind="{ '^variant': 'ghost', '^size': 'sm' }"
        class="neu-table2__page-control"
        :aria-label="text('previousPage')"
        :disabled="!state.canPrevious"
        @click="state.changePage(state.page - 1)"
        ><svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m15 5-7 7 7 7" /></svg
      ></NeuButton>
      <span class="neu-table2__visually-hidden"
        >{{ text('page') + ' ' + state.humanPage + ' '
        }}<template v-if="state.pageCount !== null">{{
          ' ' + text('of') + ' ' + (state.pageCount || 1) + ' '
        }}</template></span
      >
      <NeuButton
        v-for="entry in pageButtons"
        :key="entry.key"
        variant="ghost"
        size="sm"
        v-bind="{ '^variant': 'ghost', '^size': 'sm' }"
        class="neu-table2__page-number"
        :aria-label="text('page') + ' ' + (entry.page + 1)"
        :aria-current="entry.page === state.page ? 'page' : undefined"
        @click="state.changePage(entry.page)"
        >{{ entry.page + 1 }}</NeuButton
      >
      <NeuButton
        variant="ghost"
        size="sm"
        v-bind="{ '^variant': 'ghost', '^size': 'sm' }"
        class="neu-table2__page-control"
        :aria-label="text('nextPage')"
        :disabled="!state.canNext"
        @click="state.changePage(state.page + 1)"
        ><svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m9 5 7 7-7 7" /></svg></NeuButton
      ><NeuButton
        variant="ghost"
        size="sm"
        v-bind="{ '^variant': 'ghost', '^size': 'sm' }"
        class="neu-table2__page-control"
        :aria-label="text('lastPage')"
        :disabled="!state.canLast"
        @click="state.changePage((state.pageCount ?? 1) - 1)"
        ><svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M17 5v14M7 5l7 7-7 7" /></svg
      ></NeuButton>
      <NeuNumberInput
        v-if="options?.showPageJump"
        class="neu-table2__page-jump"
        size="sm"
        v-bind="{ '^size': 'sm' }"
        :label="text('goToPage')"
        :floating-label="true"
        :min="1"
        :format-options="pageJumpFormat"
        :value="state.humanPage"
        @change="jump"
      />
      <NeuSelect
        v-if="state.pageSizeOptions.length"
        ref="pageSizeControl"
        class="neu-table2__page-size"
        size="sm"
        mode="single"
        v-bind="{ '^size': 'sm', '^mode': 'single' }"
        :floating-label="false"
        :aria-label="text('rowsPerPage')"
        :options="sizes"
        :option-disabled="disabledSize"
        :value="state.pageSize"
        @update:value="changeSize"
      />
      <span v-if="report" class="neu-table2__pagination-report">{{ report }}</span>
    </template>
    <span v-if="edit" class="neu-table2__edit-actions" data-neu-selection-stop="">
      <template v-if="edit.active"
        ><NeuButton
          size="sm"
          type="button"
          v-bind="{ '^size': 'sm' }"
          :disabled="edit.pending"
          @click="edit.commit()"
          >{{ text('save') }}</NeuButton
        ><NeuButton
          size="sm"
          variant="outline"
          type="button"
          v-bind="{ '^size': 'sm', '^variant': 'outline' }"
          @click="edit.cancel()"
          >{{ text('cancel') }}</NeuButton
        ></template
      >
      <NeuButton
        v-else
        size="sm"
        variant="ghost"
        type="button"
        v-bind="{ '^size': 'sm', '^variant': 'ghost' }"
        :disabled="edit.disabled"
        :aria-label="edit.label"
        @click="edit.begin($event)"
        ><IconOutlet
          icon="edit"
          :fallback-path="neuStructuralIconPath('edit')"
          :stroke-width="1.75"
          size="1rem"
          v-bind="{ '^size': '1rem' }"
          aria-hidden="true"
        />{{ ' ' + text('edit', '') + ' ' }}</NeuButton
      >
    </span></neu-table-query-controls
  >
</template>
<style scoped src="./table-query-controls.css"></style>
