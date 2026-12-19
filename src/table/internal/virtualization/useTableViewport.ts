import { computed, ref, shallowRef, watchEffect, nextTick, type Ref } from 'vue';
import type {
  NeuTableDataMode,
  NeuTableMetadata,
  NeuTableKey,
  NeuTableRangeChange,
  NeuTableVirtualizationOptions,
} from '../../public/neu-table.types';
import {
  areNeuTableRangesEqual,
  neuTableOffsetForIndex,
  projectNeuTableVirtualWindow,
  projectNeuTableSpacerSizes,
  type NeuTableViewportGeometry,
} from './neu-table-virtualization';
import type { NeuTableClientPipelineResult } from '../client-pipeline/neu-table-client-pipeline';
import { neuTableIdentityToken } from '../identity/neu-table-row-identity';

export function useTableViewport<T extends object, K extends NeuTableKey, F extends string>(
  props: {
    dataMode: NeuTableDataMode;
    metadata: NeuTableMetadata;
    virtualizationOptions: NeuTableVirtualizationOptions;
    rowKey: (row: T) => K;
  },
  pipeline: Readonly<Ref<NeuTableClientPipelineResult<T, F>>>,
  host: Ref<HTMLElement | undefined>,
  publish: (change: NeuTableRangeChange) => void,
) {
  const viewport = ref<HTMLElement>();
  const geometry = shallowRef<NeuTableViewportGeometry>({
    measured: false,
    scrollTop: 0,
    viewportSize: 0,
  });
  const count = computed(() =>
    props.dataMode === 'remote' ? props.metadata.totalItems : pipeline.value.page.length,
  );
  const projection = computed(() =>
    props.virtualizationOptions.enabled
      ? projectNeuTableVirtualWindow({
          geometry: geometry.value,
          total: count.value,
          virtualization: props.virtualizationOptions,
        })
      : null,
  );
  const request = computed(() =>
    props.dataMode === 'remote' ? (projection.value?.request ?? null) : null,
  );
  const windowRows = computed(() => {
    const rows = pipeline.value.page;
    const render = projection.value?.render;
    if (!render) return { rows, start: 0, end: rows.length };
    if (props.dataMode === 'client') {
      const items = rows.slice(render.start, render.end);
      return { rows: items, start: render.start, end: render.start + items.length };
    }
    const range = props.metadata.dataRange;
    if (!range || !rows.length) return { rows: [], start: render.start, end: render.start };
    const start = Math.max(render.start, range.start);
    const end = Math.min(
      render.end,
      range.start + Math.min(rows.length, Math.max(0, range.end - range.start)),
    );
    if (end <= start) return { rows: [], start, end: start };
    const items = rows.slice(start - range.start, end - range.start);
    return { rows: items, start, end: start + items.length };
  });
  const spacers = computed(() =>
    projection.value
      ? projectNeuTableSpacerSizes({
          itemSize: projection.value.itemSize,
          mounted: windowRows.value,
          total: count.value,
        })
      : { before: 0, after: 0 },
  );
  let last: NeuTableRangeChange | undefined;
  function update(scrollTop: number, viewportSize: number, reason: NeuTableRangeChange['reason']) {
    if (!props.virtualizationOptions.enabled) return;
    const g = geometry.value;
    if (g.measured && g.scrollTop === scrollTop && g.viewportSize === viewportSize) return;
    geometry.value = { measured: true, scrollTop, viewportSize };
    const current = projection.value;
    if (
      !current ||
      (last &&
        areNeuTableRangesEqual(last.visible, current.visible) &&
        areNeuTableRangesEqual(last.render, current.render))
    )
      return;
    last = { visible: current.visible, render: current.render, reason };
    publish(last);
  }
  watchEffect((cleanup) => {
    const el = viewport.value;
    if (!props.virtualizationOptions.enabled || !el) return;
    count.value;
    let frame: number | undefined;
    let reason: NeuTableRangeChange['reason'] = 'resize';
    function schedule(next: NeuTableRangeChange['reason']) {
      reason = next;
      frame ??= requestAnimationFrame(() => {
        frame = undefined;
        update(el!.scrollTop, el!.clientHeight, reason);
      });
    }
    const scroll = () => schedule('scroll');
    const observer =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => schedule('resize'));
    el.addEventListener('scroll', scroll, { passive: true });
    observer?.observe(el);
    schedule('resize');
    cleanup(() => {
      observer?.disconnect();
      el.removeEventListener('scroll', scroll);
      if (frame !== undefined) cancelAnimationFrame(frame);
    });
  });
  const sameKey = (key: K) => (row: T) =>
    neuTableIdentityToken(props.rowKey(row)) === neuTableIdentityToken(key);
  function indexFor(key: K) {
    const remote = props.dataMode === 'remote';
    const range = props.metadata.dataRange;
    if (remote && !range) return null;
    const i = pipeline.value.page.findIndex(sameKey(key));
    return i < 0 ? null : i + (remote ? range!.start : 0);
  }
  function scroll(index: number) {
    const el = viewport.value,
      options = props.virtualizationOptions;
    if (!el || !options.enabled) return false;
    const offset = neuTableOffsetForIndex(index, options.itemSize);
    if (offset === null) return false;
    el.scrollTop = offset;
    update(offset, el.clientHeight, 'programmatic');
    return true;
  }
  async function scrollTo(target: { index?: number; key?: K }) {
    if (!props.virtualizationOptions.enabled) return;
    const index = target.index ?? (target.key === undefined ? null : indexFor(target.key));
    if (
      index === null ||
      !Number.isInteger(index) ||
      index < 0 ||
      (count.value !== null && index >= count.value)
    )
      return;
    if (scroll(index)) await nextTick();
  }
  function focus(key: K, columnId: string) {
    const partition = pipeline.value.partition;
    const isPinned = partition.start.some(sameKey(key)) || partition.end.some(sameKey(key));
    const index = isPinned ? null : indexFor(key);
    if (!isPinned && index === null) return false;
    const apply = () => {
      const row = [...(host.value?.querySelectorAll<HTMLElement>('tr[data-row-token]') ?? [])].find(
        (r) => r.dataset.rowToken === neuTableIdentityToken(key),
      );
      const cell = [...(row?.querySelectorAll<HTMLElement>('td[data-column-id]') ?? [])].find(
        (c) => c.dataset.columnId === columnId,
      );
      cell?.focus();
      return cell !== undefined;
    };
    if (apply()) return true;
    if (index === null || !scroll(index)) return false;
    nextTick(apply);
    return true;
  }
  return { viewport, count, projection, request, windowRows, spacers, scrollTo, focus };
}
