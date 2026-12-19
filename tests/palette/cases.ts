export const data = [
  {
    kind: 'action',
    id: 'save',
    label: 'Save',
    icon: 'S',
    shortcut: '⌘S',
    keywords: ['write'],
    description: 'This page',
    group: 'File',
  },
  { kind: 'action', id: 'lock', label: 'Locked', disabled: true, group: 'File' },
  { kind: 'action', id: 'tree', label: 'Árbol' },
  { kind: 'router', id: 'home', label: 'Home', routerLink: ['/home'], group: 'Go' },
  {
    kind: 'link',
    id: 'link',
    label: 'Link',
    href: 'https://example.test/',
    target: '_blank',
    group: 'Go',
  },
];
