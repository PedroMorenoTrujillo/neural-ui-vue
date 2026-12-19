export const data = (() => {
  const relation = (keys) => ({
    status: 'loaded',
    keys,
    total: keys.length,
    relationRevision: 1,
    appliedRequestId: null,
    completeness: 'complete',
  });
  const hierarchy = {
    hierarchyRevision: 1,
    queryRevision: 1,
    roots: relation([1, 4]),
    children: [{ parentKey: 1, relation: relation([2, 3]) }],
  };
  const rows = ['Root', 'First', 'Child', 'Another'].map((name, i) => ({ name, id: i + 1 }));
  const columns = ['name', 'id'].map((field) => ({
    id: field,
    header: field === 'name' ? 'Name' : 'ID',
    field,
    sort: { field },
    edit: { field },
    filter: { field, rules: ['contains'], defaultRule: 'contains' },
    align: field === 'id' ? 'end' : 'start',
  }));
  const key = (r) => r.id;
  const query = { page: 0, pageSize: 25, sort: [], filters: null, search: '' };
  const multiple = {
    mode: 'checkbox',
    indicator: 'checkbox',
    selectOnRowClick: true,
    range: true,
    modifier: 'toggle',
    propagation: 'loaded-subtree',
    toggleAllScope: 'visible',
  };
  const single = { mode: 'single', indicator: 'radio', selectOnRowClick: true, allowClear: true };
  const editing = {
    mode: 'cell',
    validate: ({ draft }) => (draft.name === 'Bad' ? 'Invalid name' : true),
  };
  const options = {
    dataMode: 'client',
    virtualizationOptions: { enabled: false },
    layout: { hidden: [], order: [], widths: {}, pinnedStart: [], pinnedEnd: [] },
    appearance: {
      density: 'normal',
      borders: 'rows',
      striped: false,
      stickyHeader: false,
      responsive: 'contained-scroll',
    },
    data: rows,
    hierarchy,
    columns,
    rowKey: key,
    hierarchyOptions: { treeColumnId: 'name', indentSize: 16 },
    selectionOptions: multiple,
    filterOptions: {
      surfaces: ['row'],
      globalFields: ['name'],
      predicates: {},
      commit: 'immediate',
      debounceMs: 0,
    },
    editingOptions: editing,
    interactionOptions: {
      navigation: 'row',
      wrapFocus: false,
      announceChanges: false,
      contextMenuAction: true,
    },
    exportOptions: { formats: ['csv', 'json', 'xlsx'], defaultFilename: 'tree-table' },
  };
  const unloaded = {
    status: 'unloaded',
    keys: [],
    relationRevision: 2,
    appliedRequestId: null,
    total: null,
  };
  const many = Array.from({ length: 2000 }, (_, i) => ({ id: i, name: 'Product ' + i }));
  const virtual = {
    data: many,
    hierarchy: { ...hierarchy, roots: relation(many.map(key)), children: [] },
    virtualizationOptions: { enabled: true, itemSize: 48, overscan: 2 },
  };
  const variants = {
    virtual,
    reversed: {
      ...virtual,
      hierarchy: {
        ...virtual.hierarchy,
        hierarchyRevision: 2,
        roots: relation(many.map(key).reverse()),
      },
    },
    remote: { dataMode: 'remote', data: [], hierarchy: { ...hierarchy, roots: unloaded, children: [] } },
    remoteError: {
      dataMode: 'remote',
      data: [],
      hierarchy: {
        ...hierarchy,
        roots: { ...unloaded, status: 'error', error: 'failure' },
        children: [],
      },
    },
    lazy: {
      dataMode: 'remote',
      data: [rows[0], rows[3]],
      hierarchy: { ...hierarchy, children: [{ parentKey: 1, relation: unloaded }] },
    },
    loaded: { dataMode: 'remote' },
    single: { selectionOptions: single },
    row: { editingOptions: { mode: 'row' } },
    plain: { selectionOptions: { mode: 'none' }, editingOptions: { mode: 'none' } },
    layout: {
      layout: {
        hidden: [],
        widths: { name: '210px' },
        order: ['id', 'name'],
        pinnedStart: [],
        pinnedEnd: [],
      },
      appearance: {
        density: 'compact',
        striped: true,
        borders: 'cells',
        stickyHeader: true,
        responsive: 'stacked',
      },
    },
    explicit: { filterOptions: { ...options.filterOptions, commit: 'explicit' } },
    invalid: { hierarchyOptions: { treeColumnId: 'missing', indentSize: 12 } },
    empty: { data: [], hierarchy: { ...hierarchy, roots: relation([]), children: [] } },
    loading: {
      data: [],
      hierarchy: {
        ...hierarchy,
        roots: { status: 'loading', relationRevision: 2, keys: [], appliedRequestId: 1, total: null },
        children: [],
      },
    },
    error: {
      data: [],
      hierarchy: {
        ...hierarchy,
        roots: {
          status: 'error',
          relationRevision: 3,
          keys: [],
          appliedRequestId: 1,
          total: null,
          error: 'broken',
        },
        children: [],
      },
    },
  };
  return { query, options, resolve: (m) => ({ ...options, ...variants[m] }) };
})();
