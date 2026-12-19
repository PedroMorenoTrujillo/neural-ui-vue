export const initial = { button: {}, input: { label: 'Ciudad', name: 'city', hint: 'Municipio' } };
export const detailed = {
  button: {
    tone: 'success',
    variant: 'outline',
    size: 'lg',
    icon: 'add',
    fullWidth: true,
    iconPosition: 'end',
    ariaLabel: 'Guardar ciudad',
  },
  input: {
    label: 'Localidad',
    inputId: 'place',
    name: 'city',
    floatingLabel: false,
    placeholder: 'Ciudad',
    size: 'sm',
    icon: 'search',
    iconPosition: 'right',
    startIcon: true,
    endIcon: true,
    autocomplete: 'address-level2',
    pattern: [/\w+/],
    minLength: 2,
    maxLength: 20,
    min: '1',
    max: '20',
    required: true,
    dirty: true,
    touched: true,
  },
};
export const invalid = {
  button: { tone: 'danger', disabled: true, variant: 'ghost', size: 'sm', icon: 'missing' },
  input: {
    ...detailed.input,
    errorMessage: 'Revisa el valor',
    invalid: true,
    pending: true,
    pattern: [/a/, /b/],
    iconPosition: 'left',
    size: 'lg',
  },
};
export const busy = {
  button: { loading: true, iconOnly: true, icon: 'add', ariaLabel: 'Añadir' },
  input: { label: 'Ciudad', readonly: true, errors: [{ kind: 'required' }] },
};
export const locked = {
  button: { icon: 'provided' },
  input: { label: 'Ciudad', disabled: true, icon: 'provided', type: 'email' },
};
export const hidden = {
  button: { icon: 'add', iconOnly: true, ariaLabel: 'Añadir' },
  input: { hidden: true, label: 'Secreto', type: 'password' },
};
