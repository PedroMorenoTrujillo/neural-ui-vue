export const rows = [
  { id: 1, city: 'Madrid' },
  { id: 2, city: 'Sevilla' },
  { id: 3, city: 'Granada' },
];
export const columns = [{ id: 'city', header: 'Ciudad', field: 'city', sort: { field: 'city' } }];
export const rowKey = (row: (typeof rows)[number]) => row.id;
export const selectionOptions = {
  mode: 'multiple',
  indicator: 'none',
  selectOnRowClick: true,
  modifier: 'toggle',
  range: true,
  toggleAllScope: 'page',
} as const;
export const options = rows.map(({ city, id }) => ({ value: id, label: city, disabled: id === 2 }));
export const selection = { kind: 'keys', keys: [] } as const;
export const query = { page: 0, pageSize: 25, search: '', sort: [], filters: null };
export const filterOptions = {
  surfaces: [],
  globalFields: [],
  predicates: {},
  debounceMs: 0,
  commit: 'immediate',
};

export const editableColumns = columns.map((c) => ({ ...c, edit: { field: 'city' } }));
export const editing = {
  mode: 'cell',
  activation: 'click',
  commitOnBlur: true,
  validate: (e) => {
    if (e.changes.some((c) => c.value === 'Toledo'))
      return new Promise((resolve) => {
        (window as any).completeValidation = () => resolve([]);
      });
    return e.changes.some((c) => !c.value) ? [{ code: 'required', message: 'Required' }] : [];
  },
};
export function apply(rows, event) {
  return rows.map((row) => (row.id === event.key ? { ...row, city: event.changes[0].value } : row));
}
