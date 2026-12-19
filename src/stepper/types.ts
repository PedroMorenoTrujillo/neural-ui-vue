export interface NeuStepperStep {
  /** Etiqueta del paso / Step label */
  label: string;
  /** Descripción corta opcional / Optional short description */
  description?: string;
  /** Marca el paso como completado externamente / Marks the step as completed externally */
  completed?: boolean;
  /** Desactiva el paso / Disables the step */
  disabled?: boolean;
}
