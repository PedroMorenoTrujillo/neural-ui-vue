<script setup lang="ts">
import { shallowRef, computed, ref, onBeforeUnmount } from 'vue';
import NeuButton from '../button/ButtonControl.vue';
import NeuSelect from '../select/SelectControl.vue';
import type { NeuSelectOption } from '../select/neu-select.types';
import NeuInput from '../input/InputControl.vue';
import type { NeuDataViewMode, NeuDataViewPageEvent, NeuDataViewSortOption } from './types';
const props = withDefaults(
  defineProps<{
    items?: readonly unknown[];
    mode?: NeuDataViewMode;
    modes?: readonly NeuDataViewMode[];
    modeLabels?: Partial<Record<NeuDataViewMode, string>>;
    viewSwitcher?: boolean;
    viewAriaLabel?: string;
    searchable?: boolean;
    searchFields?: readonly string[];
    searchPlaceholder?: string;
    searchAriaLabel?: string;
    sortOptions?: readonly NeuDataViewSortOption[];
    sortAriaLabel?: string;
    pagination?: boolean;
    pageSize?: number;
    total?: number | undefined;
    currentPage?: number | undefined;
    emptyLabel?: string;
    loading?: boolean;
    loadingLabel?: string;
    previousLabel?: string;
    nextLabel?: string;
    paginationAriaLabel?: string;
    trackBy?: (index: number, item: unknown) => unknown;
  }>(),
  {
    items: () => [],
    mode: 'list',
    modes: () => ['list', 'grid', 'table'],
    modeLabels: () => ({}),
    viewSwitcher: true,
    viewAriaLabel: 'View mode',
    searchable: true,
    searchFields: () => [],
    searchPlaceholder: 'Search...',
    searchAriaLabel: 'Search items',
    sortOptions: () => [],
    sortAriaLabel: 'Sort items',
    pagination: true,
    pageSize: 9,
    total: undefined,
    currentPage: undefined,
    emptyLabel: 'No items found',
    loading: false,
    loadingLabel: 'Loading...',
    previousLabel: 'Previous',
    nextLabel: 'Next',
    paginationAriaLabel: 'Data view pagination',
    trackBy: (index: number) => index,
  },
);
const dispatch = defineEmits<{
  modeChange: [NeuDataViewMode];
  searchChange: [string];
  sortChange: [string];
  pageChange: [NeuDataViewPageEvent];
}>();
let disposed = false;
onBeforeUnmount(() => {
  disposed = true;
});
const searchTouched = ref(false),
  sortTouched = ref(false),
  searchDirty = ref(false),
  sortDirty = ref(false);
const formClasses = (touched: boolean, dirty: boolean) => [
  touched ? 'ng-touched' : 'ng-untouched',
  dirty ? 'ng-dirty' : 'ng-pristine',
  'ng-valid',
];
const query = shallowRef('');
const localPage = shallowRef(1);
const sortKey = shallowRef('');
const _selectSortOptions = computed<NeuSelectOption[]>(() =>
  props.sortOptions.map((option) => ({ label: option.label, value: option.value })),
);
const showToolbar = computed(
  () => props.searchable || props.sortOptions.length > 0 || props.viewSwitcher,
);
const filteredItems = computed(() => {
  if (props.total !== undefined) {
    return props.items;
  }
  const q = query.value.trim().toLowerCase();
  const rows = props.items;
  const sort = props.sortOptions.find((option) => option.value === sortKey.value);

  const filtered = q
    ? rows.filter((item) => searchableText(item, props.searchFields).toLowerCase().includes(q))
    : rows;

  if (!sort) {
    return filtered;
  }

  const direction = sort.direction ?? 'asc';
  return [...filtered].sort((left, right) => {
    const a = valueFor(left, sort.value);
    const b = valueFor(right, sort.value);
    const result = String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true });
    return direction === 'asc' ? result : -result;
  });
});
const effectivePage = computed(() => {
  const page = props.currentPage ?? localPage.value;
  return Number.isFinite(page) ? Math.max(1, Math.trunc(page)) : 1;
});
const _pageSize = computed(() => {
  const size = props.pageSize;
  return Number.isFinite(size) ? Math.max(1, Math.trunc(size)) : 1;
});
const pageCount = computed(() => {
  const rawCount = props.total ?? filteredItems.value.length;
  const count = Number.isFinite(rawCount) ? Math.max(0, rawCount) : 0;
  return Math.max(1, Math.ceil(count / _pageSize.value));
});
const pagedItems = computed(() => {
  if (!props.pagination || props.total !== undefined) {
    return filteredItems.value;
  }
  const size = _pageSize.value;
  const start = (Math.min(effectivePage.value, pageCount.value) - 1) * size;
  return filteredItems.value.slice(start, start + size);
});
function setMode(mode: NeuDataViewMode): void {
  if (disposed) return;
  if (mode === props.mode || !props.modes.includes(mode)) return;
  dispatch('modeChange', mode);
}
function modeLabel(mode: NeuDataViewMode): string {
  return (
    props.modeLabels[mode] ??
    ({ list: 'List', grid: 'Grid', table: 'Table' } satisfies Record<NeuDataViewMode, string>)[mode]
  );
}
function setQuery(value: string): void {
  if (disposed) return;

  if (query.value === value) return;
  query.value = value;
  if (props.currentPage === undefined) localPage.value = 1;
  dispatch('searchChange', value);
}
function setSort(value: string): void {
  if (disposed) return;

  if (sortKey.value === value) return;
  sortKey.value = value;
  dispatch('sortChange', value);
}
function previousPage(): void {
  setPage(Math.max(1, effectivePage.value - 1));
}
function nextPage(): void {
  setPage(Math.min(pageCount.value, effectivePage.value + 1));
}
function trackItem(index: number, item: unknown): unknown {
  return props.trackBy(index, item);
}
function displayItem(item: unknown): string {
  if (item === null || item === undefined) {
    return '';
  }
  if (typeof item === 'object') {
    return JSON.stringify(item);
  }
  return String(item);
}
function setPage(page: number): void {
  if (disposed) return;
  const clamped = Number.isFinite(page)
    ? Math.min(pageCount.value, Math.max(1, Math.trunc(page)))
    : effectivePage.value;
  if (clamped === effectivePage.value) return;
  if (props.currentPage === undefined) localPage.value = clamped;
  dispatch('pageChange', { page: clamped, pageSize: _pageSize.value });
}
function searchableText(item: unknown, fields: readonly string[]): string {
  if (!fields.length || typeof item !== 'object' || item === null) {
    return displayItem(item);
  }
  return fields.map((field) => valueFor(item, field)).join(' ');
}
function valueFor(item: unknown, field: string): unknown {
  if (typeof item !== 'object' || item === null) {
    return item;
  }
  return field.split('.').reduce<unknown>((value, key) => {
    if (typeof value !== 'object' || value === null) {
      return undefined;
    }
    return (value as Record<string, unknown>)[key];
  }, item);
}
defineExpose({
  query,
  page: localPage,
  sortKey,
  showToolbar,
  filteredItems,
  effectivePage,
  pageCount,
  pagedItems,
  setMode,
  modeLabel,
  setQuery,
  setSort,
  previousPage,
  nextPage,
  trackItem,
  displayItem,
});
</script>
<template>
  <neu-data-view class="neu-data-view" :class="'neu-data-view--' + mode"
    ><template v-if="$slots.header"><slot name="header" /></template
    ><template v-if="showToolbar"
      ><div class="neu-data-view__toolbar"
        ><template v-if="searchable"
          ><label class="neu-data-view__search"
            ><span class="neu-data-view__sr">{{ searchAriaLabel }}</span
            ><NeuInput
              type="search"
              size="sm"
              v-bind="{ '^size': 'sm', '^type': 'search' }"
              :floating-label="false"
              :placeholder="searchPlaceholder"
              :value="query"
              @update:value="
                searchDirty = true;
                setQuery($event);
              "
              @touch="searchTouched = true"
              :class="formClasses(searchTouched, searchDirty)" /></label></template
        ><template v-if="sortOptions.length"
          ><NeuSelect
            class="neu-data-view__sort"
            :floating-label="false"
            :placeholder="sortAriaLabel"
            :options="_selectSortOptions"
            size="sm"
            v-bind="{ '^size': 'sm' }"
            :value="sortKey"
            @update:value="
              sortDirty = true;
              setSort($event ?? '');
            "
            @touch="sortTouched = true"
            :class="formClasses(sortTouched, sortDirty)" /></template
        ><template v-if="viewSwitcher"
          ><div class="neu-data-view__modes" role="group" :aria-label="viewAriaLabel"
            ><template v-for="(item, $index) in modes" :key="item"
              ><NeuButton
                type="button"
                class="neu-data-view__mode"
                tone="neutral"
                variant="ghost"
                size="sm"
                :aria-pressed="mode === item"
                :class="{ 'neu-data-view__mode--active': mode === item }"
                @click="setMode(item)"
                v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'ghost' }"
                >{{ ' ' }}{{ modeLabel(item) }}{{ ' ' }}</NeuButton
              ></template
            ></div
          ></template
        ></div
      ></template
    ><template v-if="loading"
      ><div class="neu-data-view__loading" role="status">{{ loadingLabel }}</div></template
    ><template v-else-if="pagedItems.length === 0"
      ><div class="neu-data-view__empty" role="status">{{ emptyLabel }}</div></template
    ><template v-else
      ><ul class="neu-data-view__items"
        ><template v-for="(item, i) in pagedItems" :key="trackItem(i, item) as PropertyKey"
          ><li class="neu-data-view__item"
            ><template v-if="$slots.item"
              ><slot name="item" v-bind="{ item, $implicit: item, index: i }" /></template
            ><template v-else>{{ ' ' }}{{ displayItem(item) }}{{ ' ' }}</template></li
          ></template
        ></ul
      ></template
    ><template v-if="pagination && pageCount > 1"
      ><nav class="neu-data-view__pagination" :aria-label="paginationAriaLabel"
        ><NeuButton
          type="button"
          tone="neutral"
          variant="solid"
          size="sm"
          :disabled="effectivePage <= 1"
          @click="previousPage()"
          v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'solid' }"
          >{{ ' ' }}{{ previousLabel }}{{ ' ' }}</NeuButton
        ><span>{{ effectivePage }}{{ ' / ' }}{{ pageCount }}</span
        ><NeuButton
          type="button"
          tone="neutral"
          variant="solid"
          size="sm"
          :disabled="effectivePage >= pageCount"
          @click="nextPage()"
          v-bind="{ '^size': 'sm', '^tone': 'neutral', '^variant': 'solid' }"
          >{{ ' ' }}{{ nextLabel }}{{ ' ' }}</NeuButton
        ></nav
      ></template
    ><template v-if="$slots.footer"><slot name="footer" /></template
  ></neu-data-view>
</template>
