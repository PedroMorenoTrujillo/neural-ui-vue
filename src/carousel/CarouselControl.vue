<script setup lang="ts" generic="T">
import { computed, ref, inject, onMounted, onBeforeUnmount } from 'vue';
const props = withDefaults(
  defineProps<{
    items?: readonly T[];
    page?: number | null;
    initialPage?: number;
    numVisible?: number;
    numScroll?: number;
    responsiveOptions?: readonly NeuCarouselResponsiveOption[];
    circular?: boolean;
    autoplayInterval?: number;
    showIndicators?: boolean;
    showNavigators?: boolean;
    orientation?: 'horizontal' | 'vertical';
    verticalViewPortHeight?: string;
    ariaLabel?: string;
    indicatorLabel?: string;
    previousLabel?: string;
    nextLabel?: string;
    emptyLabel?: string;
    trackBy?: Track<T>;
  }>(),
  {
    initialPage: 0,
    numVisible: 1,
    numScroll: 1,
    autoplayInterval: 0,
    showIndicators: true,
    showNavigators: true,
    orientation: 'horizontal',
    verticalViewPortHeight: '20rem',
    ariaLabel: 'Carousel',
    indicatorLabel: 'Carousel pages',
    previousLabel: 'Previous items',
    nextLabel: 'Next items',
    emptyLabel: 'No items',
  },
);
import type { ObjectDirective } from 'vue';
const vBlockSize: ObjectDirective<HTMLElement, string | undefined> = {
  getSSRProps: (binding) => (binding.value ? { style: { blockSize: binding.value } } : {}),
  mounted: (el, binding) => {
    if (binding.value) el.style.blockSize = binding.value;
  },
  updated: (el, binding) => {
    if (binding.value !== binding.oldValue) el.style.blockSize = binding.value ?? '';
  },
};
const activeClass = 'neu-carousel__indicator--active';
const vIndicator: ObjectDirective<HTMLButtonElement, boolean> = {
  getSSRProps: (binding) => (binding.value ? { class: activeClass } : {}),
  mounted: (el, binding) => {
    el.classList.toggle(activeClass, binding.value);
  },
  updated: (el, binding) => {
    el.classList.toggle(activeClass, binding.value);
  },
};
import { watchEffect } from 'vue';
import { NEURAL_LOCALE } from '../foundation/locale';
import type { NeuCarouselPageEvent, NeuCarouselResponsiveOption } from './types';
type Track<I> = (index: number, item: I) => unknown;
const list = computed(() => props.items ?? []);
const emit = defineEmits<{ pageChange: [NeuCarouselPageEvent] }>();
const locale = inject(NEURAL_LOCALE, 'en'),
  lang = () => (typeof document === 'undefined' ? locale : document.documentElement.lang || locale);
const activeLocale = ref(lang()),
  isPaused = ref(false),
  _reducedMotion = ref(false),
  _browserReady = ref(false),
  _viewportWidth = ref<number | null>(null),
  _page = ref<number | null>(null);
let _timer: ReturnType<typeof setTimeout> | null = null,
  _pointerStart: { x: number; y: number } | null = null,
  _lastEffectiveScroll = 1;
const autoplayLabel = computed(() => {
  const es = activeLocale.value.toLowerCase().startsWith('es');
  return (isPaused.value ? (es ? 'Reanudar ' : 'Resume ') : es ? 'Pausar ' : 'Pause ') + props.ariaLabel;
});
let observer: MutationObserver | undefined, motion: MediaQueryList | undefined;
const resize = () => {
  _viewportWidth.value = window.innerWidth;
};
const updateMotion = () => {
  _reducedMotion.value = motion?.matches ?? false;
};
onMounted(() => {
  observer = new MutationObserver(() => (activeLocale.value = lang()));
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  resize();
  window.addEventListener('resize', resize, { passive: true });
  motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  updateMotion();
  motion?.addEventListener?.('change', updateMotion);
  _browserReady.value = true;
});
onBeforeUnmount(() => {
  observer?.disconnect();
  window.removeEventListener('resize', resize);
  motion?.removeEventListener?.('change', updateMotion);
  stopAutoplay();
});
const matchedResponsiveOption = computed(() => {
  const viewportWidth = _viewportWidth.value;
  if (viewportWidth == null) return undefined;
  return [...(props.responsiveOptions ?? [])]
    .filter((option) => Number.isFinite(breakpointValue(option.breakpoint)))
    .sort((first, second) => breakpointValue(first.breakpoint) - breakpointValue(second.breakpoint))
    .find((option) => breakpointValue(option.breakpoint) >= viewportWidth);
});
const resolvedNumVisible = computed(() => matchedResponsiveOption.value?.numVisible ?? props.numVisible);
const resolvedNumScroll = computed(() => matchedResponsiveOption.value?.numScroll ?? props.numScroll);
const effectiveVisible = computed(() =>
  Math.max(1, Math.min(resolvedNumVisible.value, list.value.length || 1)),
);
const effectiveScroll = computed(() => Math.max(1, resolvedNumScroll.value));
const pageCount = computed(() =>
  Math.max(
    1,
    Math.ceil(Math.max(0, list.value.length - effectiveVisible.value) / effectiveScroll.value) + 1,
  ),
);
const currentPage = computed(() => clampPage(props.page ?? _page.value ?? props.initialPage));
const first = computed(() =>
  Math.min(
    currentPage.value * effectiveScroll.value,
    Math.max(0, list.value.length - effectiveVisible.value),
  ),
);
const visibleItems = computed(() => list.value.slice(first.value, first.value + effectiveVisible.value));
const pages = computed(() => Array.from({ length: pageCount.value }, (_, index) => index));
const canPrevious = computed(() => props.circular || currentPage.value > 0);
const canNext = computed(() => props.circular || currentPage.value < pageCount.value - 1);
function setPage(page: number, user = false): void {
  const next = clampPage(page);
  if (next === currentPage.value) return;
  if (props.page == null) _page.value = next;
  if (user)
    emit('pageChange', {
      page: next,
      first: Math.min(
        next * effectiveScroll.value,
        Math.max(0, list.value.length - effectiveVisible.value),
      ),
    });
}
function previous(): void {
  setPage(currentPage.value - 1, true);
}
function next(): void {
  setPage(currentPage.value + 1, true);
}
function onKeydown(event: KeyboardEvent): void {
  const target = event.target;
  if (target instanceof HTMLElement && target.closest('.neu-carousel__item')) return;
  const rtl = props.orientation === 'horizontal' && isRtl(event.currentTarget);
  if (event.key === 'ArrowUp' || event.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) {
    event.preventDefault();
    previous();
  }
  if (event.key === 'ArrowDown' || event.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
    event.preventDefault();
    next();
  }
  if (event.key === 'Home') {
    event.preventDefault();
    setPage(0, true);
  }
  if (event.key === 'End') {
    event.preventDefault();
    setPage(pageCount.value - 1, true);
  }
}
function onPointerDown(event: PointerEvent): void {
  _pointerStart = { x: event.clientX, y: event.clientY };
}
function onPointerCancel(): void {
  _pointerStart = null;
}
function onDragStart(event: DragEvent): void {
  // Native image drag cancels pointerup, preventing the carousel swipe from completing.
  if (event.target instanceof HTMLImageElement) event.preventDefault();
}
function onPointerUp(event: PointerEvent): void {
  if (!_pointerStart) return;
  const delta =
    props.orientation === 'vertical' ? event.clientY - _pointerStart.y : event.clientX - _pointerStart.x;
  _pointerStart = null;
  if (Math.abs(delta) <= 36) return;
  const towardsPrevious =
    delta > 0 !== (props.orientation === 'horizontal' && isRtl(event.currentTarget));
  towardsPrevious ? previous() : next();
}
function itemLabel(index: number): string {
  return activeLocale.value.toLowerCase().startsWith('es')
    ? `Elemento ${index + 1} de ${list.value.length}`
    : `Item ${index + 1} of ${list.value.length}`;
}
function pageLabel(page: number): string {
  return activeLocale.value.toLowerCase().startsWith('es')
    ? `Página ${page + 1} de ${pageCount.value}`
    : `Page ${page + 1} of ${pageCount.value}`;
}
function isRtl(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.closest('[dir]')?.getAttribute('dir') === 'rtl' ||
      document.defaultView?.getComputedStyle(target).direction === 'rtl')
  );
}
function breakpointValue(breakpoint: string | number): number {
  return Number.parseInt(String(breakpoint), 10);
}
function clampPage(page: number): number {
  const count = pageCount.value;
  if (props.circular) return ((Math.trunc(page) % count) + count) % count;
  return Math.max(0, Math.min(count - 1, Math.trunc(page)));
}
function scheduleAutoplay(interval: number): void {
  _timer = setTimeout(() => {
    _timer = null;
    if (props.circular || canNext.value) {
      next();
      scheduleAutoplay(interval);
    }
  }, interval);
}
function stopAutoplay(): void {
  if (_timer) clearTimeout(_timer);
  _timer = null;
}
watchEffect(() => {
  const scroll = effectiveScroll.value;
  effectiveVisible.value;
  list.value;
  props.circular;
  if (props.page != null) {
    _lastEffectiveScroll = scroll;
    return;
  }
  const current = _page.value;
  const next =
    current === null
      ? clampPage(props.initialPage)
      : clampPage(
          scroll === _lastEffectiveScroll
            ? current
            : Math.floor((current * _lastEffectiveScroll) / scroll),
        );
  if (current !== next) _page.value = next;
  _lastEffectiveScroll = scroll;
});
watchEffect(() => {
  const interval = props.autoplayInterval;
  const paused = isPaused.value;
  const reducedMotion = _reducedMotion.value;
  const count = pageCount.value;
  const ready = _browserReady.value;
  stopAutoplay();
  if (ready && interval > 0 && count > 1 && !reducedMotion && !paused) scheduleAutoplay(interval);
});
defineExpose({
  matchedResponsiveOption,
  resolvedNumVisible,
  resolvedNumScroll,
  effectiveVisible,
  effectiveScroll,
  pageCount,
  page: currentPage,
  first,
  visibleItems,
  pages,
  canPrevious,
  canNext,
  setPage,
  previous,
  next,
  onKeydown,
  onPointerDown,
  onPointerCancel,
  onDragStart,
  onPointerUp,
  itemLabel,
  pageLabel,
});
</script>
<template>
  <neu-carousel class="neu-carousel" :class="{ 'neu-carousel--vertical': orientation === 'vertical' }"
    ><section
      class="neu-carousel__root"
      role="region"
      :aria-label="ariaLabel"
      @keydown="onKeydown"
      @pointerdown="onPointerDown"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @dragstart="onDragStart"
      ><slot name="header" /><template v-if="list.length"
        ><div class="neu-carousel__content"
          ><button
            v-if="showNavigators"
            type="button"
            class="neu-carousel__nav"
            :disabled="!canPrevious"
            :aria-label="previousLabel"
            @click="previous"
            ><svg
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path :d="orientation === 'vertical' ? 'm6 15 6-6 6 6' : 'm15 18-6-6 6-6'" /></svg></button
          ><div
            class="neu-carousel__viewport"
            v-block-size="orientation === 'vertical' ? verticalViewPortHeight : undefined"
            aria-live="off"
            ><div
              class="neu-carousel__track"
              :style="{
                gridTemplateColumns:
                  orientation === 'horizontal'
                    ? 'repeat(' + effectiveVisible + ', minmax(0, 1fr))'
                    : undefined,
              }"
              ><div
                v-for="(item, i) in visibleItems"
                :key="trackBy ? (trackBy(first + i, item) as PropertyKey) : first + i"
                class="neu-carousel__item"
                role="group"
                :aria-label="itemLabel(first + i)"
                ><slot name="item" :item="item" :index="first + i">{{
                  ' ' + String(item) + ' '
                }}</slot></div
              ></div
            ></div
          ><button
            v-if="showNavigators"
            type="button"
            class="neu-carousel__nav"
            :disabled="!canNext"
            :aria-label="nextLabel"
            @click="next"
            ><svg
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
              focusable="false"
            >
              <path
                :d="orientation === 'vertical' ? 'm6 9 6 6 6-6' : 'm9 18 6-6-6-6'"
              /></svg></button></div
        ><div class="neu-carousel__controls"
          ><div
            v-if="showIndicators && pageCount > 1"
            class="neu-carousel__indicators"
            role="group"
            :aria-label="indicatorLabel"
            ><button
              v-for="num in pages"
              :key="num"
              type="button"
              :aria-pressed="num === currentPage"
              :aria-label="pageLabel(num)"
              v-indicator="num === currentPage"
              @click="setPage(num, true)"
              ><span aria-hidden="true" /></button></div
          ><button
            v-if="autoplayInterval > 0 && pageCount > 1"
            type="button"
            class="neu-carousel__autoplay"
            :aria-label="autoplayLabel"
            :aria-pressed="isPaused"
            @click="isPaused = !isPaused"
            >{{ isPaused ? '▶' : 'Ⅱ' }}</button
          ></div
        ></template
      ><div v-else class="neu-carousel__empty" role="status">{{ emptyLabel }}</div
      ><slot name="footer" /></section
  ></neu-carousel>
</template>
<style scoped lang="scss" src="./neu-carousel.component.scss"></style>
