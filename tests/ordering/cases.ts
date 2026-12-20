export const data = [
  { label: 'Alba', value: 'a' },
  { label: 'Bob', value: 'b', disabled: true },
  { label: 'Ana', value: 'c' },
  { label: 'Dan', value: 'd' },
  { label: 'Elena', value: 'e' },
];

// Drag and arrow availability for disabled rows now intentionally differs.
// Compare the shared behavior on enabled rows, then test both disabled contracts.
export const enabledRows = data.map(row => ({ ...row, disabled: false }));
