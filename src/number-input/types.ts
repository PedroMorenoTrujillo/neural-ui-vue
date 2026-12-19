
export type NeuNumberInputLayout = 'horizontal' | 'stacked' | 'vertical';
export type NeuNumberInputState = 'valid' | 'incomplete' | 'invalid';

interface NeuNumberInputFormatBase {
  readonly locale: string;
  readonly minimumFractionDigits?: number;
  readonly maximumFractionDigits?: number;
  readonly useGrouping?: boolean;
}

export type NeuNumberInputFormatOptions =
  | (NeuNumberInputFormatBase & {
      readonly style?: 'decimal';
      readonly currency?: never;
    })
  | (NeuNumberInputFormatBase & {
      readonly style: 'currency';
      readonly currency: string;
    });

export interface NeuNumberInputDetail {
  readonly rawText: string;
  readonly value: number | null;
  readonly state: NeuNumberInputState;
}
