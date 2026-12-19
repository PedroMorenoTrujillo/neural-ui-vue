export const data = (() => {
  const options = ['Alicante', 'Almeria', 'Berlin', 'Tokyo'].map((label, value) => ({
    label,
    value,
    disabled: value === 1,
  }));
  return {
    options,
    empty: [],
    groups: [{ label: 'Cities', items: options }],
    many: Array.from({ length: 100 }, (_, value) => ({ value, label: 'City ' + value })),
  };
})();
