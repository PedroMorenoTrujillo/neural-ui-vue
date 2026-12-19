export const data = (() => {
  const base = {
    rows: [
      { id: 1, city: 'Madrid', zone: 'North' },
      { id: 2, city: 'Lugo', zone: 'North' },
      { id: 3, city: 'Cadiz', zone: 'South' },
    ],
    columns: ['city', 'zone'].map((field) => ({
      id: field,
      header: field,
      field,
      edit: { field },
      sort: { field },
    })),
    key: (r) => r.id,
    metadata: (m) => ({
      totalItems: null,
      loading: m === 'loading',
      error: m === 'error' ? 'Fail' : null,
      queryRevision: 0,
      appliedRequestId: null,
    }),
    editing: {
      mode: 'row',
      activation: 'double-click',
      commitOnBlur: false,
      validate: (e) =>
        e.changes.some((c) => c.value === '')
          ? [{ code: 'required', message: 'Required', columnId: 'city' }]
          : [],
    },
    rowOptions: { reorderable: false, isDisabled: (r) => r.id === 3 },
  };
  const columns = base.columns.map((c) => ({
    ...c,
    width: '220px',
    minWidth: '100px',
    maxWidth: '420px',
    align: 'center',
  }));
  const options = {
    columns,
    data: base.rows,
    rowKey: base.key,
    columnOptions: { resizable: true, hideable: true, reorderable: true, pinnable: true },
  };
  return {
    resolve: (m) =>
      m === 'size'
        ? { ...options, columnOptions: { ...options.columnOptions, reorderable: false } }
        : options,
  };
})();
