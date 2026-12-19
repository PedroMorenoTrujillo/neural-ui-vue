export const data = {
  rows: ['A', 'B', 'C', 'D'].map((city, i) => ({ city, id: i + 1 })),
  columns: [{ id: 'city', header: 'Ciudad', field: 'city' }],
  key: (r) => r.id,
  multi: {
    mode: 'multiple',
    indicator: 'checkbox',
    selectOnRowClick: true,
    range: true,
    modifier: 'toggle',
    toggleAllScope: 'loaded',
  },
  single: { mode: 'single', indicator: 'radio', allowClear: true, selectOnRowClick: true },
  rowOptions: {
    reorderable: true,
    isDisabled: (r) => r.id === 2,
    className: (r) => ['city', 'row-' + r.id],
    pin: (r) => (r.id === 4 ? 'end' : null),
  },
  appearance: {
    density: 'compact',
    striped: true,
    borders: 'cells',
    stickyHeader: true,
    responsive: 'stacked',
  },
  expand: { enabled: true, toggleOnRowClick: true, isExpandable: (r) => r.id !== 2 },
  pages: { enabled: true, position: 'top', pageSizeOptions: [], report: 'none', showPageJump: false },
};
