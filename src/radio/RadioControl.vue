<script setup lang="ts">
import { vChecked } from '../internal/native-state';
import { computed, ref, inject, onBeforeUnmount } from 'vue';
const props = defineProps<{ value: unknown; label?: string; disabled?: boolean; inputId?: string }>();
import { useNeuId } from '../internal/id';
import { radioGroup } from './group';
const group = inject(radioGroup)!;
const field = ref<HTMLInputElement>();
const generated = useNeuId('neu-radio-');
const id = computed(() => props.inputId ?? generated);
const isChecked = computed(() => group.isSelected(props.value));
const isDisabled = computed(() => props.disabled || group.disabled());
function focus(options?: FocusOptions) {
  field.value?.focus(options);
}
const item = { focus, value: () => props.value, disabled: () => isDisabled.value };
onBeforeUnmount(group.register(item));
function change(e: Event) {
  if (group.readonly() || isDisabled.value) (e.target as HTMLInputElement).checked = isChecked.value;
  else group.select(props.value);
}
function keydown(e: KeyboardEvent) {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
    e.preventDefault();
    group.move(item, e.key);
  }
}
defineExpose({ focus, isChecked, isDisabled });
</script>
<template>
  <neu-radio class="neu-radio-host"
    ><label
      class="neu-radio"
      :class="{ 'neu-radio--checked': isChecked, 'neu-radio--disabled': isDisabled }"
      :for="id"
      ><input
        ref="field"
        type="radio"
        class="neu-radio__input"
        :id="id"
        :name="group.name.value"
        :value="value"
        v-checked="isChecked"
        :disabled="isDisabled"
        :tabindex="group.tabIndex(item)"
        :aria-checked="isChecked"
        :aria-disabled="isDisabled || undefined"
        :aria-readonly="group.readonly() || undefined"
        @click="group.readonly() && $event.preventDefault()"
        @change="change"
        @keydown="keydown"
      /><span class="neu-radio__circle" :class="{ 'neu-radio__circle--checked': isChecked }"
        ><span class="neu-radio__dot" /></span
      ><span v-if="label" class="neu-radio__label">{{ label }}</span></label
    ></neu-radio
  >
</template>
