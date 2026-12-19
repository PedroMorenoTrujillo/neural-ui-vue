export const data = (() => {
  const names = ['Food', 'Apple', 'Banana', 'Orange', 'Blocked', 'More'];
  const nodes = names.map((label, i) => ({
    key: String(i),
    label,
    data: label,
    description: i === 1 ? 'Fresh' : '',
    badge: i === 0 ? '3' : '',
    disabled: i === 4,
  }));
  const tree = {
    roots: ['0', '4', '5'],
    revision: 1,
    children: [
      { parentKey: '0', state: 'loaded', keys: ['1', '2', '3'] },
      { parentKey: '5', state: 'unloaded' },
    ],
  };
  const status = (state) => ({
    ...tree,
    revision: 2,
    children: [tree.children[0], { parentKey: '5', state, requestId: 1 }],
  });
  const rows = Array.from({ length: 100 }, (_, i) => ({ key: 'n' + i, label: 'Node ' + i, data: i }));
  return {
    normal: tree,
    rows,
    nodes,
    retry: status('error'),
    loading: status('loading'),
    invalid: { ...tree, roots: ['0', '0'] },
    empty: { roots: [], revision: 3, children: [] },
    virtual: { roots: rows.map((r) => r.key), revision: 4, children: [] },
    config: { itemSize: 40, viewportHeight: 164, buffer: 1 },
    check: { mode: 'checkbox', keys: [] },
    base: { mode: 'multiple', keys: [] },
  };
})();
