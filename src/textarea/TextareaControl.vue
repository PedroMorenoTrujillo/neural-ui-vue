<script setup lang="ts">
import { vTextValue } from '../internal/native-state';
import { computed, ref, watch, onMounted } from 'vue';
const props = withDefaults(
  defineProps<{
    name?: string;
    disabled?: boolean;
    readonly?: boolean;
    hidden?: boolean;
    invalid?: boolean;
    pending?: boolean;
    touched?: boolean;
    dirty?: boolean;
    required?: boolean;
    errors?: readonly unknown[];
    label?: string;
    ariaLabel?: string;
    ariaLabelledBy?: string;
    ariaDescribedBy?: string;
    rows?: number;
    size?: 'sm' | 'md' | 'lg';
    autoResize?: boolean;
    resizable?: boolean;
    errorMessage?: string;
    hint?: string;
    minLength?: number;
    maxLength?: number;
    pattern?: readonly RegExp[];
    inputId?: string;
  }>(),
  { ariaDescribedBy: '', rows: 3, size: 'md', resizable: true },
);
import { useNeuId } from '../internal/id';
import { useTextField } from '../internal/useTextField';
const value = defineModel<string>('value', { default: '' });
const emit = defineEmits<{ touch: [] }>();
const generated = useNeuId('neu-textarea-');
const id = computed(() => props.inputId ?? generated);
const field = ref<HTMLTextAreaElement>();
const { focused, display, hasValue, hasError, start, finish, onInput, focus, reset, blur } =
  useTextField(props, field, value, () => emit('touch'));
const describedBy = computed(
  () =>
    [
      ...new Set([
        ...props.ariaDescribedBy.split(/\s+/).filter(Boolean),
        ...(props.errorMessage ? [id.value + '-error'] : props.hint ? [id.value + '-hint'] : []),
      ]),
    ].join(' ') || undefined,
);
function resize() {
  const el = field.value;
  if (!el || !props.autoResize) return;
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + el.offsetHeight - el.clientHeight + 'px';
}
onMounted(resize);
watch([display, () => props.autoResize], resize, { flush: 'post' });
defineExpose({ focus, reset, hasValue, hasError });
</script>
<template>
  <neu-textarea
    class="neu-textarea-host"
    :class="{ 'neu-textarea-host--sm': size === 'sm', 'neu-textarea-host--lg': size === 'lg' }"
    :hidden="hidden"
    ><div
      class="neu-textarea__wrapper"
      :class="{
        'neu-textarea__wrapper--focused': focused,
        'neu-textarea__wrapper--has-value': hasValue,
        'neu-textarea__wrapper--error': hasError,
        'neu-textarea__wrapper--disabled': disabled,
      }"
    >
      <textarea
        ref="field"
        class="neu-textarea__field"
        :class="{ 'neu-textarea__field--auto-resize': autoResize }"
        :id="id"
        :rows="rows"
        placeholder=" "
        :disabled="disabled"
        :readonly="readonly"
        :required="required"
        :minlength.attr="minLength"
        :maxlength.attr="maxLength"
        :pattern.attr="pattern?.length === 1 ? pattern[0].source : undefined"
        :name.attr="name || undefined"
        :aria-label="ariaLabel || undefined"
        :aria-labelledby="ariaLabelledBy || undefined"
        :aria-describedby="describedBy"
        :aria-readonly="readonly || undefined"
        :aria-required="required || undefined"
        :aria-invalid="hasError || undefined"
        :aria-busy="pending || undefined"
        :style="{ resize: autoResize || !resizable ? 'none' : 'both' }"
        v-text-value="display"
        @compositionstart="start"
        @compositionend="finish"
        @input="
          onInput();
          resize();
        "
        @focus="focused = true"
        @blur="blur"
      ></textarea>
      <label class="neu-textarea__label" :for="id">{{ label }}</label><span
        v-if="hint && !errorMessage"
        class="neu-textarea__hint"
        :id="id + '-hint'"
        >{{ hint }}</span
      ><span v-if="errorMessage" class="neu-textarea__error" role="alert" :id="id + '-error'">{{
        ' ' + errorMessage + ' '
      }}</span></div
    ></neu-textarea
  >
</template>
<style lang="scss" src="./neu-textarea.component.scss"></style>
