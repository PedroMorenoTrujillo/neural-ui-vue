const field = { kind: 'field', size: 'md', id: '', alt: false, blocked: false, remove: false };
const error = { ...field, alt: true, id: 'price', size: 'lg' };
const status = {
  kind: 'status',
  label: '',
  tone: 'info',
  alt: false,
  show: true,
  icon: null,
  change: '',
  trend: 'neutral',
  size: 'md',
};
const alert = {
  ...status,
  alt: true,
  label: 'Resultado',
  tone: 'danger',
  change: '3%',
  trend: 'down',
  size: 'sm',
};
const svg = {
  kind: 'svg',
  text: 'Neural',
  spacing: 240,
  angle: -24,
  alpha: 0.16,
  correction: 'M',
  value: 'Neural UI',
};
export const cases = [
  field,
  error,
  { ...error, blocked: true },
  { ...error, remove: true },
  status,
  alert,
  { ...alert, show: false, tone: 'success', icon: 'add', trend: 'up' },
  { ...alert, icon: 'currency', tone: 'warning', trend: 'neutral' },
  svg,
  { ...svg, spacing: 22, angle: 400, alpha: 3, correction: 'H', value: 'España' },
  { ...svg, spacing: NaN, angle: NaN, alpha: NaN, value: 'x'.repeat(7090) },
  { ...svg, text: '', value: '' },
];
