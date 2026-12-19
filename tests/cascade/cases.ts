export const data = [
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
];
