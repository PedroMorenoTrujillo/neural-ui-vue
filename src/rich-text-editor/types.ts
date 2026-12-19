export type NeuRichTextEditorSize = 'sm' | 'md' | 'lg';
export type NeuRichTextEditorCommand =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'insertUnorderedList'
  | 'insertOrderedList'
  | 'removeFormat';

export interface NeuRichTextImageRejectedEvent {
  file: File;
  maxBytes: number;
  reason: 'size';
}

export interface NeuRichTextEditorLabels {
  toolbar: string;
  formatGroup: string;
  listsGroup: string;
  insertGroup: string;
  clearGroup: string;
  bold: string;
  italic: string;
  underline: string;
  unorderedList: string;
  orderedList: string;
  addLink: string;
  addImageUrl: string;
  clearFormat: string;
  linkUrlPrompt: string;
  linkTextPrompt: string;
  imageUrlPrompt: string;
  imageAltPrompt: string;
  imageAltFallback: string;
  pastedImageAlt: string;
}
