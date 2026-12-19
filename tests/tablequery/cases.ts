export const data = {
  rows: Array.from({ length: 17 }, (_, i) => ({
    id: i + 1,
    city: ['Madrid', 'Sevilla', 'Vigo'][i % 3] + ' ' + i,
  })),
  key: (r) => r.id,
  columns: [{ id: 'city', header: 'Ciudad', field: 'city', sort: { field: 'city' } }],
  query: { page: 0, pageSize: 2, search: '', sort: [], filters: null },
  filter: { surfaces: [], globalFields: ['city'], predicates: {}, debounceMs: 0, commit: 'explicit' },
  pages: {
    enabled: true,
    pageSizeOptions: [2, 5],
    position: 'bottom',
    report: 'range',
    showPageJump: true,
  },
  dual: { enabled: true, pageSizeOptions: [], position: 'both', report: 'summary', showPageJump: false },
  remote: (m) => !['', 'both'].includes(m),
  metadata: (m, r) => ({
    totalItems: 17,
    loading: m === 'loading',
    error: m === 'error' ? 'Fail' : null,
    queryRevision: m === 'stale' ? 1 : (r?.queryRevision ?? 0),
    appliedRequestId: m === 'stale' ? 1 : (r?.requestId ?? null),
  }),
  response: (m, q, rows) =>
    !['', 'both'].includes(m) ? rows.slice(q.page * q.pageSize, (q.page + 1) * q.pageSize) : rows,
};
