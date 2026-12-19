export const data = [
  { field: 'name', label: 'Name', rules: ['contains', 'in'] },
  { field: 'age', label: 'Age', type: 'number', rules: ['equals', 'between', 'isNull'] },
];
