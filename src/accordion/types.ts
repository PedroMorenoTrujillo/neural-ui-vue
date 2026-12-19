export type NeuAccordionKey = string | number;
export interface NeuAccordionItem<K extends NeuAccordionKey = string> {
  /** ID único del panel / Unique panel ID */
  readonly id: K;
  /** Título del encabezado / Header title */
  readonly title: string;
  /** Contenido HTML saneado opcional / Optional sanitized HTML content */
  readonly content?: string;
  /** Deshabilita este panel / Disables this panel */
  readonly disabled?: boolean;
}
export interface NeuAccordionHeaderContext<
  T extends NeuAccordionItem<NeuAccordionKey> = NeuAccordionItem<NeuAccordionKey>,
> {
  readonly $implicit: T;
  readonly expanded: boolean;
}
export interface NeuAccordionBodyContext<
  T extends NeuAccordionItem<NeuAccordionKey> = NeuAccordionItem<NeuAccordionKey>,
> {
  readonly $implicit: T;
  readonly expanded: boolean;
}
export interface NeuAccordionPanelToggle<K extends NeuAccordionKey = string> {
  readonly id: K;
  readonly expanded: boolean;
}
