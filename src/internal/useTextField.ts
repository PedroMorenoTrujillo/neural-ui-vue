import { computed, ref, onBeforeUnmount, type Ref } from 'vue';
export function useTextField(
  props: {
    disabled?: boolean;
    readonly?: boolean;
    invalid?: boolean;
    errors?: readonly unknown[];
    errorMessage?: string;
  },
  field: Readonly<Ref<HTMLInputElement | HTMLTextAreaElement | undefined>>,
  value: Ref<string>,
  touch: () => void,
) {
  const focused = ref(false);
  const draft = ref<string | null>(null);
  let base = '',
    committed: string | null = null,
    composing = false,
    destroyed = false;
  const display = computed(() => {
    const current = typeof value.value === 'string' ? value.value : '';
    return draft.value !== null && current === base ? draft.value : current;
  });
  const hasValue = computed(() => display.value.length > 0);
  const hasError = computed(() => !!(props.invalid || props.errors?.length || props.errorMessage));
  function blocked() {
    return destroyed || props.disabled || props.readonly;
  }
  function onInput() {
    if (blocked()) return;
    const next = field.value!.value;
    if (composing) {
      draft.value = next;
      return;
    }
    const duplicate = committed === next;
    committed = null;
    if (!duplicate) value.value = next;
  }
  function start() {
    if (blocked()) return;
    composing = true;
    base = display.value;
    draft.value = field.value!.value;
    committed = null;
  }
  function finish() {
    if (!composing) return;
    const next = field.value!.value;
    // The IME draft is displayed while the bound value still holds the original.
    // Only an external write should supersede the composition.
    const superseded = (value.value ?? '') !== base;
    cancel();
    if (blocked() || superseded) return;
    committed = next;
    value.value = next;
  }
  function cancel() {
    composing = false;
    draft.value = null;
    committed = null;
  }
  function syncNativeValue() {
    if (!blocked() && field.value && field.value.value !== value.value) value.value = field.value.value;
  }
  function focus(options?: FocusOptions) {
    field.value?.focus(options);
  }
  function reset() {
    cancel();
    focused.value = false;
  }
  function blur() {
    if (composing) finish();
    reset();
    touch();
  }
  onBeforeUnmount(() => {
    destroyed = true;
    cancel();
  });
  return {
    focused,
    display,
    hasValue,
    hasError,
    start,
    finish,
    onInput,
    focus,
    reset,
    blur,
    syncNativeValue,
  };
}
