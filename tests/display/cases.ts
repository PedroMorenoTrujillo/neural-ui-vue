const base = {
  section: 0,
  name: 'María del Mar',
  label: '',
  alt: false,
  padding: 'md',
  src: '',
  size: 'md',
  axis: 'horizontal',
  columns: 2,
  disabled: false,
};
const extra = {
  ...base,
  alt: true,
  label: 'Grupo',
  size: 'sm',
  padding: 'lg',
  columns: 6,
  axis: 'vertical',
};
const load = {
  section: 1,
  label: '',
  alt: false,
  size: 'md',
  amount: 23.5,
  variant: 'rect',
  show: true,
  color: '',
  disabled: false,
  total: 0,
  items: [
    { label: 'A', value: 1, color: 'red' },
    { label: 'B', value: 2 },
  ],
};
export const cases = [
  base,
  extra,
  { ...base, disabled: true, name: '🙌🏽', columns: NaN, padding: 'none', size: 'xl' },
  {
    ...extra,
    src: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="8" height="8"%3E%3Crect width="8" height="8"/%3E%3C/svg%3E',
  },
  load,
  {
    ...load,
    alt: true,
    label: 'Cargando',
    size: 'lg',
    color: 'navy',
    amount: 190,
    variant: 'circle',
    total: 1.5,
  },
  {
    ...load,
    amount: -3,
    variant: 'text',
    total: 10,
    items: [
      { label: 'A', value: -1 },
      { label: 'B', value: NaN },
    ],
  },
  { ...load, disabled: true, show: false, size: 'sm', items: [], total: NaN },
  { ...load, amount: NaN, show: false, items: [] },
];
