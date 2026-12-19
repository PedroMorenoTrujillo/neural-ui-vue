export const data = [
  { key: 'new', label: 'New', icon: 'add', command: () => window.events.push('command') },
  { key: 'hidden', label: 'Hidden', visible: false },
  { key: 'sep', label: 'Sep', separator: true },
  { key: 'off', label: 'Locked', disabled: true },
  {
    key: 'file',
    label: 'File',
    children: [
      { key: 'read', label: 'Read' },
      { key: 'save', label: 'Save', shortcut: '⌘S' },
    ],
  },
  { key: 'edit', label: 'Edit', badge: 2, children: [{ key: 'undo', label: 'Undo' }] },
];
