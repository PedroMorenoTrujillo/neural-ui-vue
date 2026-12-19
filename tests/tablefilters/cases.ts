export const data = {
  rows: [
    { id: 1, name: 'Alice', amount: 2 },
    { id: 2, name: 'Alba', amount: 8 },
    { id: 3, name: 'Pol', amount: 17 },
  ],
  key: (r) => r.id,
  columns: [
    {
      id: 'name',
      header: 'Name',
      field: 'name',
      filter: { field: 'name', rules: ['contains', 'equals', 'isEmpty'] },
    },
    {
      id: 'amount',
      header: 'Amount',
      field: 'amount',
      filter: { field: 'amount', rules: ['equals', 'greaterThan', 'between'] },
    },
  ],
  row: { surfaces: ['row'], globalFields: [], debounceMs: 0, commit: 'explicit', predicates: {} },
  immediate: {
    surfaces: ['row'],
    globalFields: [],
    debounceMs: 35,
    commit: 'immediate',
    predicates: {},
  },
  menu: { surfaces: ['menu'], globalFields: [], debounceMs: 0, commit: 'explicit', predicates: {} },
  query: { page: 0, pageSize: 5, filters: null, sort: [], search: '' },
};
