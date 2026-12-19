import type { NeuIconKey } from '../foundation/icons';
export interface NeuSplitButtonAction {
  /** Identificador único de la acción / Unique action identifier */
  id: string;
  /** Texto visible / Visible text */
  label: string;
  /** Canonical registered neural-icons name. */
  icon?: NeuIconKey;
  /** Deshabilita esta acción individualmente / Disables this action individually */
  disabled?: boolean;
  /** Separador visual encima de este item / Visual separator above this item */
  divider?: boolean;
}
