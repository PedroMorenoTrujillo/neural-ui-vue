import { computed, nextTick, onBeforeUnmount, shallowRef, watch, type Ref } from 'vue';
import type {
  NeuTableColumn,
  NeuTableKey,
  NeuTableEditingOptions,
  NeuTableEditState,
  NeuTableEditCommit,
  NeuTableEditChange,
  NeuTableEditCancel,
  NeuTableEditError,
  NeuTableFilterOptions,
  NeuTableQuery,
  NeuTableSortOptions,
  NeuTableSelectionOptions,
  NeuTableRowOptions,
} from '../../public/neu-table.types';
import { neuTableIdentityToken } from '../identity/neu-table-row-identity';
import { areNeuTableQuerySlicesEqual } from '../query-ui/neu-table-query-transitions';
import { isNeuTableRowDisabled } from '../selection/neu-table-selection';
import {
  buildNeuTableEditCommit,
  createNeuTableEditSession,
  neuTableEditStateToken,
  neuTableEditValueSignal,
  reconcileNeuTableEditSource,
  setNeuTableEditDraftValue,
  type NeuTableEditSession,
} from './neu-table-editing';

export function useCellEditor<T extends object, K extends NeuTableKey, F extends string>(
  props: {
    dataMode: string;
    virtualizationOptions: { enabled: boolean };
    editingOptions: NeuTableEditingOptions<T, K, F>;
    editState: NeuTableEditState<K>;
    columns: readonly NeuTableColumn<T, F>[];
    query: NeuTableQuery<F>;
    sortOptions: NeuTableSortOptions;
    filterOptions: NeuTableFilterOptions<T, F>;
    rowKey: (row: T) => K;
    rowOptions: NeuTableRowOptions<T, K>;
    selectionOptions: NeuTableSelectionOptions<T>;
  },
  data: Readonly<Ref<readonly T[]>>,
  host: Ref<HTMLElement | undefined>,
  emit: {
    (event: 'editStateChange', value: NeuTableEditChange<K>): void;
    (event: 'editCommit', value: NeuTableEditCommit<T, K, F>): void;
    (event: 'editCancel', value: NeuTableEditCancel<T, K>): void;
  },
  restore: (target: { key: K; columnId: string }) => boolean,
) {
  const session = shallowRef<NeuTableEditSession<T, K, F> | null>(null);
  let generation = 0;
  let closed: string | null = null;
  const token = computed(() => neuTableEditStateToken(props.editState));
  function focusCell() {
    const s = session.value;
    if (!s) return;
    const column = s.state.kind === 'cell' ? s.state.columnId : s.draft.value.keys().next().value;
    if (column !== undefined) restore({ key: s.state.key, columnId: column });
  }
  function cancel(reason: NeuTableEditCancel<T, K>['reason']) {
    const s = session.value;
    if (!s) return;
    focusCell();
    closed = token.value;
    session.value = null;
    emit('editCancel', { key: s.state.key, row: s.row, reason });
    emit('editStateChange', { next: { kind: 'none' }, source: 'cancel' });
  }
  watch(
    () => props.query,
    (next, last) => {
      if (!areNeuTableQuerySlicesEqual(last, next, props.sortOptions, props.filterOptions.equals))
        cancel('consumer');
    },
  );
  watch(
    [token, data, () => props.columns, () => props.rowKey],
    ([current, rows, columns], [last]) => {
      if (current !== last) {
        closed = null;
        session.value = null;
      }
      const state = props.editState;
      if (state.kind === 'none' || closed === current) return;
      const s = session.value;
      if (s && [...s.draft.value.keys()].some((id) => !columns.some((c) => c.id === id)))
        return cancel('consumer');
      const row = rows.find(
        (item) => neuTableIdentityToken(props.rowKey(item)) === neuTableIdentityToken(state.key),
      );
      if (!s) {
        if (row)
          session.value = createNeuTableEditSession({ generation: ++generation, state, row, columns });
      } else if (!row && props.dataMode === 'remote' && props.virtualizationOptions.enabled) return;
      else if (
        !row ||
        reconcileNeuTableEditSource(s, row, columns, props.filterOptions.equals) === 'changed'
      ) {
        cancel('data-change');
      }
    },
    { immediate: true },
  );
  onBeforeUnmount(() => (session.value = null));
  function commit() {
    const s = session.value;
    if (!s || s.requestPending) return;
    const proposal = buildNeuTableEditCommit(s);
    const version = ++s.validationVersion;
    function finish(errors: readonly NeuTableEditError[]) {
      if (!s || session.value !== s || version !== s.validationVersion) return;
      s.pending.value = false;
      s.errors.value = errors;
      if (errors.length) return;
      s.requestPending = true;
      focusCell();
      if (proposal.changes.length) emit('editCommit', proposal);
      emit('editStateChange', { next: { kind: 'none' }, source: 'commit' });
    }
    const fail = () => finish([{ code: 'validation', message: 'Validation failed' }]);
    const options = props.editingOptions;
    if (options.mode === 'none' || !options.validate) return finish([]);
    try {
      const result = options.validate(proposal);
      if (result instanceof Promise) {
        s.pending.value = true;
        void result.then(finish, fail);
      } else finish(result);
    } catch {
      fail();
    }
  }
  const editor = session;
  function editorFor(key: K, columnId: string) {
    const s = session.value;
    if (!s || s.keyToken !== neuTableIdentityToken(key) || !s.draft.value.has(columnId)) return [];
    return [
      {
        columnId,
        keyToken: s.keyToken,
        id: 'neu-table-editor-' + s.keyToken.replace(/[^a-zA-Z0-9_-]/g, '_') + '-' + columnId,
        valueSignal: neuTableEditValueSignal(s, columnId),
        errors: computed(() =>
          s.errors.value.filter((e) => e.columnId === undefined || e.columnId === columnId),
        ),
        pending: s.pending,
        setValue: (value: unknown) => setNeuTableEditDraftValue(s, columnId, value),
        commit,
        cancel: () => cancel('consumer'),
      },
    ];
  }
  function activate(event: Event, row: T, key: K, column: NeuTableColumn<T, F>, button = false) {
    const options = props.editingOptions;
    if (
      options.mode === 'none' ||
      !column.edit ||
      isNeuTableRowDisabled(row, props.selectionOptions, props.rowOptions)
    )
      return;
    const keyboard = event instanceof KeyboardEvent;
    if (keyboard) {
      if (
        event.target !== event.currentTarget ||
        !(
          (options.activation === 'enter' && event.key === 'Enter') ||
          (options.activation === 'f2' && event.key === 'F2')
        )
      )
        return;
    } else if (!button) {
      if (event.type !== (options.activation === 'double-click' ? 'dblclick' : options.activation))
        return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          'button,a,input,select,textarea,[contenteditable],[data-neu-selection-stop]',
        )
      )
        return;
    }
    const next: NeuTableEditState<K> =
      options.mode === 'row' ? { kind: 'row', key } : { kind: 'cell', key, columnId: column.id };
    if (neuTableEditStateToken(next) === token.value) return;
    event.preventDefault();
    event.stopPropagation();
    emit('editStateChange', { next, source: keyboard ? 'keyboard' : 'pointer' });
    nextTick(() => {
      const id =
        'neu-table-editor-' +
        neuTableIdentityToken(key).replace(/[^a-zA-Z0-9_-]/g, '_') +
        '-' +
        column.id;
      (
        host.value?.ownerDocument.getElementById(id) ??
        host.value?.querySelector<HTMLInputElement>('.neu-table2__editor input')
      )?.focus();
    });
  }
  return { editor, editorFor, activate, cancel, commit };
}
