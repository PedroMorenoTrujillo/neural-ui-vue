const rows = Array.from({ length: 500 }, (_, i) => ({ id: String(i), name: 'Task ' + (i + 1), hours: i % 8 + 1 }));
const loaded = (keys: string[]) => ({
  status: 'loaded', keys, total: keys.length, relationRevision: 1, appliedRequestId: null, completeness: 'complete',
});
export const options = {
  data: rows,
  columns: ['name', 'hours'].map(field => ({ id: field, field, header: field })),
  rowKey: (row: typeof rows[number]) => row.id,
  hierarchy: {
    hierarchyRevision: 1, queryRevision: 0,
    roots: loaded(rows.map(row => row.id)),
    children: rows.map(row => ({ parentKey: row.id, relation: loaded([]) })),
  },
  hierarchyOptions: { treeColumnId: 'name', indentSize: 20 },
  virtualizationOptions: { enabled: true, itemSize: 44, overscan: 5 },
};
