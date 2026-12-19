export const data = [
  {
    key: 'files',
    label: 'Files',
    icon: 'files',
    badge: 3,
    children: [
      {
        key: 'open',
        label: 'Open',
        children: [
          {
            key: 'doc',
            label: 'Document',
            command: ({ item }) => window.events.push('cmd:' + item.key),
          },
        ],
      },
      { key: 'new', label: 'New', shortcut: '⌘ N' },
    ],
  },
  { key: 'sep', separator: true, label: '' },
  { key: 'skip', disabled: true, label: 'Skip' },
  { key: 'more', label: 'More', children: [{ key: 'help', label: 'Help' }] },
];
