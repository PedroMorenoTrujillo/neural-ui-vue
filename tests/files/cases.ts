export const data = [
  { id: 'docs', name: 'Docs', parentId: null, kind: 'folder' },
  { id: 'empty', name: 'Locked', parentId: null, kind: 'folder', readonly: true },
  { id: 'file', name: 'readme.txt', parentId: null, kind: 'file' },
  { id: 'note', name: 'Note', parentId: 'docs', kind: 'file' },
  { id: 'a', name: 'A', parentId: 'b', kind: 'folder' },
  { id: 'b', name: 'B', parentId: 'a', kind: 'folder' },
];
