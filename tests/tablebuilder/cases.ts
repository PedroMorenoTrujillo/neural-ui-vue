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
    filter: { field: c.field, defaultRule: 'contains', rules: ['contains', 'equals', 'isEmpty'] },
  }));
  const options = {
    columns,
    data: base.rows,
    rowKey: base.key,
    filterOptions: {
      surfaces: ['builder'],
      globalFields: [],
      predicates: {},
      commit: 'immediate',
      debounceMs: 0,
    },
  };
  return {
    resolve: (m) =>
      m === 'global'
        ? { ...options, filterOptions: { ...options.filterOptions, globalFields: ['city'] } }
        : options,
  };
})();
