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
  const rows = Array.from({ length: 2000 }, (_, i) => ({ id: i, city: 'Town ' + i, zone: 'Z' }));
  const options = {
    columns: base.columns,
    rowKey: base.key,
    data: rows,
    virtualizationOptions: { enabled: true, itemSize: 48, overscan: 2, requestStep: 25 },
    metadata: { ...base.metadata(''), totalItems: rows.length },
    dataMode: 'client',
  };
  return {
    resolve: (m) =>
      typeof m === 'object'
        ? {
            ...options,
            dataMode: 'remote',
            data: rows.slice(m.range.start, m.range.end),
            metadata: { ...options.metadata, appliedRequestId: m.requestId, dataRange: m.range },
          }
        : m === 'remote'
          ? {
              ...options,
              dataMode: 'remote',
              data: [],
              metadata: { ...options.metadata, loading: true },
            }
          : options,
  };
})();
