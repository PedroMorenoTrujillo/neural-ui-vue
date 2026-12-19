export const data = {
  items: [
    { id: 'a', title: 'One', time: '10', description: 'Ready', tone: 'success', icon: 'M0 0L12 12' },
    { id: 'b', title: 'Two' },
  ],
  columns: [
    { id: 'a', label: 'A' },
    { id: 'b', label: 'B', description: 'Day' },
    { id: 'c', label: 'C' },
  ],
  rows: [
    {
      id: 'r',
      label: 'Room',
      description: 'One',
      items: [
        { id: 'a', title: 'Meet', start: 'b', span: 5, subtitle: 'Setup', meta: '30m' },
        { id: 'b', title: 'Hidden', start: 'd' },
      ],
    },
  ],
};
