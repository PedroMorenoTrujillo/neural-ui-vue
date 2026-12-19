import type { NeuFilterConstraint } from '../table/public/neu-table.types';
export interface NeuFilterBuilderField<F extends string> {
  readonly field: F;
  readonly label: string;
  readonly rules?: readonly NeuFilterConstraint<F>['rule'][];
  readonly type?: 'text' | 'number';
}

export interface NeuFilterBuilderEditorContext<F extends string> {
  readonly $implicit: NeuFilterConstraint<F>;
  readonly field: NeuFilterBuilderField<F> | undefined;
  readonly readonly: boolean;
  readonly setValue: (value: unknown) => void;
}

export interface NeuFilterBuilderLabels {
  readonly root: string;
  readonly group: string;
  readonly operator: string;
  readonly all: string;
  readonly any: string;
  readonly field: string;
  readonly rule: string;
  readonly value: string;
  readonly addCondition: string;
  readonly addGroup: string;
  readonly remove: string;
  readonly reset: string;
  readonly apply: string;
  readonly invalidValue: string;
  readonly rules: Record<NeuFilterConstraint<string>['rule'], string>;
}
