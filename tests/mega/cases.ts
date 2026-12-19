export const data = [
  {
    key: 'files',
    label: 'Files',
    kind: 'panel',
    icon: 'folder',
    badge: 4,
    panel: {
      columns: [
        {
          key: 'a',
          groups: [
            {
              key: 'b',
              label: 'Actions',
              items: [
                {
                  key: 's',
                  label: 'Save',
                  kind: 'command',
                  command: ({ item }) => window.events.push('do:' + item.key),
                },
                { key: 'l', label: 'Local', kind: 'link', routerLink: ['/page', 12], active: true },
                { key: 'no', label: 'No access', kind: 'link', url: '#', disabled: true },
              ],
            },
          ],
        },
      ],
    },
  },
  {
    key: 'tools',
    label: 'Tools',
    kind: 'panel',
    panel: {
      columns: [
        {
          key: 'c',
          groups: [
            { key: 'g', items: [{ key: 'd', label: 'Docs', kind: 'link', url: 'https://example.org' }] },
          ],
        },
      ],
    },
  },
  {
    key: 'ed',
    label: 'Edit',
    kind: 'command',
    command: ({ item }) => window.events.push('do:' + item.key),
  },
  { key: 'href', label: 'Web', kind: 'link', url: '#page', target: '_blank', rel: 'noopener' },
  { key: 'about', kind: 'link', label: 'About', routerLink: '/about' },
];
