import type { NeuIconKey } from '../foundation/icons';
export interface NeuNavItem {
  id: string;
  label: string;
  icon: NeuIconKey;
  /** Ruta Vue interna (Vue Router). Excluye `href`. / Internal Vue route (Vue Router). Excludes `href`. */
  route?: string;
  /** URL externa. Se abre en nueva pestaña. Excluye `route`. / External URL. Opens in a new tab. Excludes `route`. */
  href?: string;
  /** Ítems hijo (nivel 2). Cada hijo puede tener sus propios `children` (nivel 3). / Child items (level 2). Each child can have its own `children` (level 3). */
  children?: NeuNavItem[];
  badge?: string;
  badgeTone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  disabled?: boolean;
  /** Applied current-page state, owned by the consumer. */
  active?: boolean;
}
