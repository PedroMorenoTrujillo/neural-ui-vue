export interface NeuImportColumn {
  readonly key: string;
  readonly label: string;
  readonly required?: boolean;
  readonly validate?: (value: string) => string | null;
}

export type RecordRow = Readonly<Record<string, string>>;

