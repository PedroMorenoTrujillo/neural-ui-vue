export const data = (() => {
  const a = {
      id: 'a',
      title: 'Write',
      description: 'Draft',
      tags: ['UI', 'UX'],
      priority: 'high',
      assignee: { name: 'Marta Ruiz' },
      dueDate: 'Friday',
    },
    b = { id: 'b', title: 'Locked', disabled: true },
    c = { id: 'c', title: 'Release' };
  const x = { id: 'todo', title: 'Todo', wipLimit: 1, cards: [a, b] },
    y = { id: 'done', title: 'Done', color: '#0066cc', cards: [c] };
  return {
    normal: [x, y],
    duplicate: [x, x],
    card: [x, { ...y, cards: [a] }],
    empty: [{ ...x, cards: [] }],
  };
})();
