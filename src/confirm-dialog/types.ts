export interface NeuConfirmDialogData {
  title?: string;
  message: string;
  acceptLabel?: string;
  rejectLabel?: string;
  rejectVariant?: 'secondary' | 'danger';
  acceptVariant?: 'primary' | 'danger';
}
