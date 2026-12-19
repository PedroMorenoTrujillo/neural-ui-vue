export const data = {
  nodes: [
    { value: 'locked', label: 'Locked', disabled: true },
    {
      value: 'food',
      label: 'Food',
      children: [
        {
          value: 'fruit',
          label: 'Fruit',
          children: [
            { value: 'apple', label: 'Apple' },
            { value: 'berry', label: 'Berry' },
          ],
        },
        { value: 'meat', label: 'Meat' },
      ],
    },
    { value: 'water', label: 'Water' },
    { value: 'lazy', label: 'More', lazy: true },
  ],
  many: Array.from({ length: 100 }, (_, i) => ({ label: 'Item ' + i, value: 'k' + i })),
  config: { enabled: true, itemSize: 36, viewportHeight: 144, buffer: 1 },
  normal: {},
};
