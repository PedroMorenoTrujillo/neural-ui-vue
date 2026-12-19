export interface NeuFileEntry {
  readonly id: string;
  readonly parentId: string | null;
  readonly name: string;
  readonly kind: 'file' | 'folder';
  readonly readonly?: boolean;
}

export type NeuFileRequest =
  | { kind: 'open' | 'remove'; entry: NeuFileEntry }
  | { kind: 'rename'; entry: NeuFileEntry; name: string }
  | { kind: 'create'; parentId: string | null; name: string }
  | { kind: 'upload'; parentId: string | null; files: readonly File[] };

