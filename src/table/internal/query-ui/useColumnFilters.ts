import { computed, shallowRef, onBeforeUnmount } from 'vue';
import { createNeuTableFieldResolver } from '../client-pipeline/neu-table-client-pipeline';
import { presentNeuTableBasicValue } from '../semantics/neu-table-basic-projections';
import type {
  NeuTableColumn,
  NeuTableFilterContext,
  NeuTableQuery,
  NeuTableFilterOptions,
  NeuTableSortOptions,
} from '../../public/neu-table.types';
import {
  type NeuTableFilterRule as Rule,
  isNeuTableFilterRule,
  findNeuTableFilterCondition,
  neuTableFilterValueFromText,
  proposeNeuTableFilters,
  removeNeuTableFilterField,
  setNeuTableFilterCondition,
} from './neu-table-query-transitions';

type Draft = { rule: Rule; value: string };
export interface FilterControls extends Draft {
  column: string;
  menu: boolean;
  rules: readonly Rule[];
  needsValue: boolean;
  explicit: boolean;
  canClear: boolean;
  setValue: (value: string, input?: HTMLInputElement) => void;
  setRule: (rule: string | null) => void;
  apply: (e?: Event) => void;
  clear: () => void;
  cancel: () => void;
}

function valueText(value: unknown) {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  if (Array.isArray(value))
    return value
      .map(presentNeuTableBasicValue)
      .filter((v) => v !== null)
      .join(', ');
  return String(presentNeuTableBasicValue(value) ?? '');
}
export function useColumnFilters<T extends object, F extends string>(
  props: {
    data: readonly T[];
    columns: readonly NeuTableColumn<T, F>[];
    query: NeuTableQuery<F>;
    filterOptions: NeuTableFilterOptions<T, F>;
    sortOptions: NeuTableSortOptions;
  },
  propose: (query: NeuTableQuery<F>) => void,
) {
  type Column = NeuTableColumn<T, F>;
  const drafts = shallowRef(new Map<string, Draft>());
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const controls = new Map<string, HTMLInputElement>();
  const menu = shallowRef<(Draft & { id: string; trigger: HTMLElement }) | null>(null);
  const resolver = computed(() => createNeuTableFieldResolver(props.columns));
  function sample(field: F) {
    for (const row of props.data) {
      const value = resolver.value.resolve(row, field);
      if (value != null) return value;
    }
  }
  function rules(col: Column): readonly Rule[] {
    const list = col.filter?.rules.filter(isNeuTableFilterRule) ?? [];
    return list.length ? list : ['equals'];
  }
  const applied = (col: Column) =>
    col.filter ? findNeuTableFilterCondition(props.query.filters, col.filter.field) : null;
  function rowState(col: Column): Draft {
    const draft = drafts.value.get(col.id),
      entry = applied(col);
    const rule =
      [
        draft && rules(col).includes(draft.rule) ? draft.rule : null,
        entry?.rule,
        col.filter?.defaultRule,
      ].find((r) => r && isNeuTableFilterRule(r)) ?? rules(col)[0];
    return { rule, value: draft?.value ?? valueText(entry?.value) };
  }
  function send(filters: NeuTableQuery<F>['filters']) {
    const next = proposeNeuTableFilters({
      query: props.query,
      filters,
      sortOptions: props.sortOptions,
      filterOptions: props.filterOptions,
    });
    if (next) propose(next);
  }
  function cancelTimer(id: string) {
    clearTimeout(timers.get(id));
    timers.delete(id);
  }
  function reset(id: string) {
    cancelTimer(id);
    const control = controls.get(id);
    controls.delete(id);
    const next = new Map(drafts.value);
    next.delete(id);
    drafts.value = next;
    return control;
  }
  function closeMenu() {
    const trigger = menu.value?.trigger;
    menu.value = null;
    if (trigger) queueMicrotask(() => trigger.focus({ preventScroll: true }));
  }
  function openMenu(col: Column, event: MouseEvent) {
    if (col.filter)
      menu.value = { id: col.id, trigger: event.currentTarget as HTMLElement, ...rowState(col) };
  }
  function clear(col: Column) {
    if (!col.filter) return;
    reset(col.id);
    send(removeNeuTableFilterField(props.query.filters, col.filter.field));
    closeMenu();
  }
  function apply(col: Column, popup: boolean) {
    const state = popup ? menu.value : rowState(col);
    if (!state || !col.filter || (popup && !rules(col).includes(state.rule))) return;
    const { field } = col.filter;
    const value = neuTableFilterValueFromText(state.rule, state.value, sample(field));
    const filters = setNeuTableFilterCondition(props.query.filters, {
      kind: 'condition',
      field,
      rule: state.rule,
      value,
    });
    if (!popup) {
      const input = reset(col.id);
      if (input) input.value = rowState(col).value;
    }
    send(filters);
    if (popup) closeMenu();
  }
  function edit(col: Column, popup: boolean, patch: Partial<Draft>, input?: HTMLInputElement) {
    if (popup) {
      if (menu.value) menu.value = { ...menu.value, ...patch };
      return;
    }
    drafts.value = new Map(drafts.value).set(col.id, { ...rowState(col), ...patch });
    if (input) controls.set(col.id, input);
    else controls.delete(col.id);
    cancelTimer(col.id);
    if (props.filterOptions.commit === 'immediate')
      timers.set(
        col.id,
        setTimeout(() => apply(col, false), Math.max(0, props.filterOptions.debounceMs)),
      );
  }
  function filter(col: Column, popup = false): FilterControls {
    const { rule, value } = popup && menu.value ? menu.value : rowState(col);
    return {
      column: col.header,
      menu: popup,
      rule,
      value,
      rules: rules(col),
      needsValue: !['isNull', 'isNotNull', 'isEmpty', 'isNotEmpty'].includes(rule),
      explicit: props.filterOptions.commit === 'explicit',
      canClear: applied(col) !== null,
      setValue: (value, input) => edit(col, popup, { value }, input),
      setRule: (rule) => {
        if (rule && isNeuTableFilterRule(rule) && rules(col).includes(rule)) edit(col, popup, { rule });
      },
      apply: (e) => {
        e?.preventDefault();
        apply(col, popup);
      },
      clear: () => clear(col),
      cancel: closeMenu,
    };
  }
  function context(col: Column): Omit<NeuTableFilterContext<T, F>, 'rule'> & { readonly rule: Rule } {
    return {
      column: col,
      sort: props.query.sort,
      value: applied(col)?.value,
      rule: rowState(col).rule,
      apply: (value, rule = rowState(col).rule) => {
        if (!col.filter || !rules(col).includes(rule)) return;
        send(
          setNeuTableFilterCondition(props.query.filters, {
            kind: 'condition',
            field: col.filter.field,
            rule,
            value,
          }),
        );
        closeMenu();
      },
      clear: () => clear(col),
    };
  }
  onBeforeUnmount(() => {
    timers.forEach((t) => clearTimeout(t));
    timers.clear();
    controls.clear();
  });
  return { filter, context, openMenu, menu };
}
