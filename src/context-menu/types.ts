export interface NeuContextMenuItem {
  /** Key para identificar la acción / Key to identify the action */
  key: string;
  /** Texto visible / Visible text */
  label: string;
  /** Icono opcional (texto/emoji) / Optional icon (text/emoji) */
  icon?: string;
  /** Separador antes de este item / Separator before this item */
  separator?: boolean;
  /** Desactiva el item / Disables the item */
  disabled?: boolean;
  /** Intención semántica / Semantic intent */
  tone?: 'neutral' | 'danger';
}

/**
 * Contexto disponible dentro de `neuContextMenuItem`.
 * Context available inside `neuContextMenuItem`.
 */
export interface NeuContextMenuItemContext {
  /** Elemento que se está renderizando / Item currently being rendered */
  $implicit: NeuContextMenuItem;
}

/** Personaliza cada opción del menú contextual / Customizes every context-menu option */
