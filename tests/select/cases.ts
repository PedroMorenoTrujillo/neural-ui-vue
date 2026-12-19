export const data = {
  items: [
    { value: 1, label: 'Alpha', group: 'A' },
    { value: 2, label: 'Beta', group: 'A', disabled: true },
    { value: 3, label: 'Alpine', group: 'B' },
    { value: 4, label: 'Gamma', group: 'B' },
  ],
  groups: [
    {
      title: 'City',
      children: [
        { label: 'Alpha', value: 1 },
        { label: 'Rome', value: 7 },
      ],
    },
  ],
  groupConfig: { labelAccessor: 'title', childrenAccessor: 'children' },
  choice: { chips: true, toggleAll: true, maxSelectedLabels: 2 },
  limit: { chips: true, toggleAll: true, selectionLimit: 1 },
  empty: [],
  rows: Array.from({ length: 50 }, (_, i) => ({ label: 'Item ' + i, value: i })),
};
