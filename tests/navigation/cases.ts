export const data = {
  crumbs: [
    { label: 'Home', route: '/home', icon: 'home' },
    { label: 'Files', route: ['/folder', 'Mi carpeta'] },
    { label: 'About', url: 'https://example.test/' },
    { label: 'Notes' },
    { label: 'Final', route: '/ignore' },
  ],
  items: [
    { key: 'one', label: 'Home', active: true, badge: 3 },
    { key: 'off', label: 'Disabled', disabled: true },
    { key: 'skip', label: 'Hidden', visible: false },
    { key: 'sep', separator: true, label: 'Divider' },
    { key: 'two', label: 'Files', routerLink: ['/folder', 10], icon: 'folder' },
    { key: 'about', label: 'About', url: 'https://example.test', target: '_blank' },
    { key: 'cmd', label: 'Open', command: () => window.events.push('command') },
  ],
};
