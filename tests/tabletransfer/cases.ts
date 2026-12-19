export const data = (() => {
  const rows = [
    { id: 1, name: 'Árbol', amount: 1 },
    { id: 2, name: '=SUM(A1)', amount: 2 },
    { id: 3, name: 'Cit,y', amount: 3 },
    { id: 4, name: '東京', amount: 4 },
  ];
  const query = { page: 0, pageSize: 2, search: '', sort: [], filters: null };
  return {
    rows,
    query,
    copy: rows.map((r) => ({ ...r })),
    key: (r) => r.id,
    columns: [
      { id: 'id', field: 'id', header: 'ID' },
      { id: 'name', field: 'name', header: 'Name', edit: { field: 'name' } },
      {
        id: 'amount',
        field: 'amount',
        header: 'Amount',
        edit: {
          field: 'amount',
          parsePaste: (v) => {
            if (!Number.isFinite(+v)) throw Error('number');
            return +v;
          },
        },
      },
    ],
    selection: { kind: 'keys', keys: [2] },
    pages: {
      enabled: true,
      pageSizeOptions: [],
      position: 'bottom',
      report: 'none',
      showPageJump: false,
    },
    editing: {
      mode: 'cell',
      activation: 'enter',
      commitOnBlur: false,
      paste: true,
      validate: async (e) => {
        if (e.changes.some((c) => c.value === 'defer'))
          return new Promise((resolve) => (window.releaseValidation = resolve));
        return e.changes.some((c) => c.value === -1)
          ? [{ columnId: 'amount', message: 'negative' }]
          : [];
      },
    },
    async output(table, format, scope) {
      const out = await table.export({ format, scope, query, fileName: 'data.' + format });
      if (out.kind === 'delegated') return out;
      const { fileName, mediaType, bytes } = out.result;
      return { kind: out.kind, fileName, mediaType, bytes: [...bytes] };
    },
  };
})();
