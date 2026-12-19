export const data = {
  config: { childrenAccessor: 'items', labelAccessor: 'title' },
  filter: {},
  groups: [
    { title: 'ES', items: [{ label: 'Madrid', value: 'M' }] },
    { title: 'FR', items: [{ label: 'Paris', value: 'P' }] },
  ],
  small: [
    { label: 'Alba', value: 'a' },
    { label: 'Bob', value: 'b', disabled: true },
    { label: 'Claire', value: 'c' },
    { label: 'Dan', value: 'd' },
    { label: 'Eve', value: 'e' },
  ],
  large: Array.from({ length: 100 }, (_, i) => ({ label: 'Person ' + i, value: i })),
};
