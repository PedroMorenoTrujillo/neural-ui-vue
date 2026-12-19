import type { ObjectDirective } from 'vue';

// Angular sets the current state without changing the reset baseline of the form.
export const vChecked: ObjectDirective<HTMLInputElement, boolean> = {
  getSSRProps: (binding) => ({ checked: binding.value }),
  mounted(el, binding) {
    el.removeAttribute('checked');
    el.checked = binding.value;
  },
  updated(el, binding) {
    if (binding.value !== binding.oldValue) el.checked = binding.value;
  },
};
export const vTextValue: ObjectDirective<HTMLTextAreaElement, string> = {
  getSSRProps: (binding) => ({ value: binding.value }),
  mounted(el, binding) {
    el.defaultValue = '';
    el.value = binding.value;
  },
  beforeUpdate(el, binding) {
    if (el.value !== binding.value) el.value = binding.value;
  },
};

export const vLiveValue: ObjectDirective<HTMLInputElement | HTMLSelectElement, number | string> = {
  getSSRProps: (binding) => ({ value: binding.value }),
  mounted(el, { value }) {
    el.removeAttribute('value');
    el.value = String(value);
  },
  updated(el, { value, oldValue }) {
    if (value !== oldValue) el.value = String(value);
  },
};
