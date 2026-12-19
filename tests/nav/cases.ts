export const data = [
  { id: 'home', label: 'Home', icon: 'home', route: '/home', badge: '5', badgeTone: 'info' },
  {
    id: 'team',
    label: 'Team',
    icon: 'users',
    children: [
      { id: 'members', label: 'Members', icon: 'user', route: '/members' },
      {
        id: 'stats',
        label: 'Stats',
        icon: 'chart',
        children: [
          { id: 'charts', label: 'Charts', icon: 'chart', route: '/stats/graph', active: true },
          { id: 'more', label: 'More', icon: 'info', href: 'https://example.org' },
        ],
      },
      { id: 'out', label: 'Outside', icon: 'link', href: 'https://example.org' },
    ],
  },
  { id: 'help', label: 'Help', icon: 'help', href: 'https://example.org' },
  { id: 'hidden', label: 'Locked', icon: 'lock', route: '/off', disabled: true },
];
