<script setup lang="ts">
import { useNeuId } from '../internal/id';
import { useNeuDialogRef } from '../modal/ref';
import type { NeuConfirmDialogData } from './types';
const dialog = useNeuDialogRef<NeuConfirmDialogData, boolean>();
const { data } = dialog;
const titleId = useNeuId('neu-confirm-title-'),
  messageId = useNeuId('neu-confirm-message-');
function accept() {
  dialog.close(true);
}
function reject() {
  dialog.close(false);
}
defineExpose({ accept, reject, data });
</script>
<template>
  <neu-confirm-dialog
    class="neu-confirm-dialog"
    role="alertdialog"
    aria-modal="true"
    :aria-labelledby="data.title ? titleId : undefined"
    :aria-label="data.title ? undefined : data.message"
    :aria-describedby="messageId"
  >
    <h2 v-if="data.title" class="neu-confirm-dialog__title" :id="titleId">{{ data.title }}</h2>
    <p class="neu-confirm-dialog__message" :id="messageId">{{ data.message }}</p>
    <div class="neu-confirm-dialog__actions">
      <button
        type="button"
        class="neu-confirm-dialog__btn neu-confirm-dialog__btn--reject"
        :class="{ 'neu-confirm-dialog__btn--danger': data.rejectVariant === 'danger' }"
        @click="reject"
        >{{ ' ' + (data.rejectLabel ?? 'Cancel') + ' ' }}</button
      >
      <button
        type="button"
        class="neu-confirm-dialog__btn"
        :class="{
          'neu-confirm-dialog__btn--primary': (data.acceptVariant ?? 'primary') === 'primary',
          'neu-confirm-dialog__btn--danger': data.acceptVariant === 'danger',
        }"
        @click="accept"
        >{{ ' ' + (data.acceptLabel ?? 'Confirm') + ' ' }}</button
      >
    </div></neu-confirm-dialog
  >
</template>
<style lang="scss" src="./neu-confirm-dialog.component.scss"></style>
