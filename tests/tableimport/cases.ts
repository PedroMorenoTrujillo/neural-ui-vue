export const data = [
  { key: 'name', label: 'Name', required: true },
  { key: 'age', label: 'Age', validate: (v: string) => (isNaN(Number(v)) ? 'Invalid age' : null) },
];
