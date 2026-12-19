export const data = [
  { key: 'A', label: 'Add', icon: 'add', active: true },
  { key: 'B', label: 'Edit', disabled: true },
  { key: 'C', label: 'Web', url: 'https://example.test/', target: '_blank' },
  { key: 'D', label: 'Delete', command: () => window.events.push('command') },
];
