export const data = {
  options: [
    { label: 'Blue', value: 1, icon: 'add' },
    { label: 'Red', value: 2 },
    { label: 'Green', value: 3, disabled: true },
  ],
  items: ['A', 'B', 'C', 'D', 'E'],
  points: [
    { breakpoint: '700px', numVisible: 2 },
    { breakpoint: 500, numVisible: 1, numScroll: 2 },
  ],
  rows: Array.from({ length: 1000 }, (_, i) => 'Row ' + i),
};
