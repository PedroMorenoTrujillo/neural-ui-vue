<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, inject } from 'vue';
import NeuSelect from '../select/SelectControl.vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import type { NeuSelectOption } from '../select/neu-select.types';
const props = withDefaults(
  defineProps<{
    page?: number;
    total?: number;
    pageSize?: number;
    pageSizeOptions?: readonly number[];
    pageSizeAriaLabel?: string;
    maxVisible?: number;
  }>(),
  {
    page: 1,
    total: 0,
    pageSize: 10,
    pageSizeOptions: () => [],
    pageSizeAriaLabel: 'Items per page',
    maxVisible: 7,
  },
);
const dispatch = defineEmits<{ pageChange: [number]; pageSizeChange: [number] }>();
const defaultLocale = inject(NEURAL_LOCALE, 'en');
const locale = () =>
  typeof document === 'undefined' ? defaultLocale : resolveDocumentLocale(document, defaultLocale);
const activeLocale = ref(locale());
const sizeSelector = ref<{ restoreValue: (value: number) => void }>();
let observer: MutationObserver | undefined;
onMounted(() => {
  if (typeof MutationObserver !== 'undefined') {
    observer = new MutationObserver(() => (activeLocale.value = locale()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
});
onBeforeUnmount(() => observer?.disconnect());
const normalizedPageSizeOptions = computed(() => [
  ...new Set(
    props.pageSizeOptions
      .map((value) => Math.trunc(value))
      .filter((value) => Number.isFinite(value) && value > 0),
  ),
]);
const pageSizeSelectOptions = computed<NeuSelectOption<number>[]>(() =>
  normalizedPageSizeOptions.value.map((size) => ({
    label: String(size),
    value: size,
  })),
);
const labels = computed(() => paginationLabels(activeLocale.value));
const resolvedPageSizeAriaLabel = computed(() => {
  const configured = props.pageSizeAriaLabel.trim();
  return configured && configured !== 'Items per page' ? configured : labels.value.itemsPerPage;
});
const totalPages = computed(() => {
  const size = Number.isFinite(props.pageSize) ? Math.max(1, props.pageSize) : 1;
  const total = Number.isFinite(props.total) ? Math.max(0, props.total) : 0;
  return Math.max(1, Math.ceil(total / size));
});
const pages = computed((): (number | -1)[] => {
  const total = totalPages.value;
  const current = props.page;
  const max = props.maxVisible;

  if (total <= max) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const half = Math.floor(max / 2);
  let start = Math.max(2, current - half + 1);
  let end = Math.min(total - 1, start + max - 3);
  if (end - start < max - 3) start = Math.max(2, end - (max - 4));

  const result: (number | -1)[] = [1];
  if (start > 2) result.push(-1);
  for (let i = start; i <= end; i++) result.push(i);
  if (end < total - 1) result.push(-1);
  result.push(total);
  return result;
});
function go(page: number): void {
  const clamped = Math.min(totalPages.value, Math.max(1, page));
  if (clamped !== props.page) {
    dispatch('pageChange', clamped);
  }
}
function changePageSize(value: string | number | null): void {
  const nextSize = Math.trunc(Number(value));
  if (!Number.isFinite(nextSize) || nextSize <= 0 || nextSize === props.pageSize) return;
  const first = Math.max(0, (Math.max(1, props.page) - 1) * Math.max(1, props.pageSize));
  const nextTotalPages = Math.max(1, Math.ceil(Math.max(0, props.total) / nextSize));
  const nextPage = Math.min(nextTotalPages, Math.floor(first / nextSize) + 1);
  dispatch('pageSizeChange', nextSize);
  if (nextPage !== props.page) dispatch('pageChange', nextPage);
  // The selector is a UI adapter; only the parent can apply the proposed size.
  sizeSelector.value?.restoreValue(props.pageSize);
}
interface NeuPaginationLocaleLabels {
  readonly pagination: string;
  readonly itemsPerPage: string;
  readonly previousPage: string;
  readonly nextPage: string;
  readonly page: (page: number) => string;
}

function resolveDocumentLocale(doc: Document, fallback: string): string {
  return doc.documentElement.lang.trim() || fallback;
}

function paginationLabels(locale: string): NeuPaginationLocaleLabels {
  return locale.toLowerCase().startsWith('es')
    ? {
        pagination: 'Paginación',
        itemsPerPage: 'Elementos por página',
        previousPage: 'Página anterior',
        nextPage: 'Página siguiente',
        page: (page) => `Página ${page}`,
      }
    : {
        pagination: 'Pagination',
        itemsPerPage: 'Items per page',
        previousPage: 'Previous page',
        nextPage: 'Next page',
        page: (page) => `Page ${page}`,
      };
}

defineExpose({
  normalizedPageSizeOptions,
  pageSizeSelectOptions,
  totalPages,
  pages,
  go,
  changePageSize,
});
</script>
<template>
  <neu-pagination
    ><nav class="neu-pagination" :aria-label="labels.pagination"
      ><template v-if="normalizedPageSizeOptions.length"
        ><NeuSelect
          ref="sizeSelector"
          class="neu-pagination__size"
          mode="single"
          size="sm"
          :floating-label="false"
          :aria-label="resolvedPageSizeAriaLabel"
          :options="pageSizeSelectOptions"
          option-label="label"
          :value="pageSize"
          @update:value="changePageSize"
          v-bind="{ '^mode': 'single', '^size': 'sm', '^optionlabel': 'label' }" /></template
      ><button
        class="neu-pagination__btn neu-pagination__btn--nav"
        type="button"
        :disabled="page <= 1"
        :aria-label="labels.previousPage"
        @click="go(page - 1)"
        ><svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <polyline points="15 18 9 12 15 6" /></svg></button
      ><template v-for="(p, $index) in pages" :key="p === -1 ? 'gap-' + $index : p"
        ><template v-if="p === -1"
          ><span class="neu-pagination__ellipsis" aria-hidden="true">…</span></template
        ><template v-else
          ><button
            class="neu-pagination__btn"
            type="button"
            :aria-label="labels.page(p)"
            :aria-current="p === page ? 'page' : undefined"
            :class="{ 'neu-pagination__btn--active': p === page }"
            @click="go(p)"
            >{{ ' ' }}{{ p }}{{ ' ' }}</button
          ></template
        ></template
      ><button
        class="neu-pagination__btn neu-pagination__btn--nav"
        type="button"
        :disabled="page >= totalPages"
        :aria-label="labels.nextPage"
        @click="go(page + 1)"
        ><svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <polyline points="9 18 15 12 9 6" /></svg></button></nav
  ></neu-pagination>
</template>
<style lang="scss" src="./neu-pagination.component.scss"></style>
