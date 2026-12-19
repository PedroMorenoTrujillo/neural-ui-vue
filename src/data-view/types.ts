export type NeuDataViewMode = 'list' | 'grid' | 'table';
export type NeuDataViewSortDirection = 'asc' | 'desc';

export interface NeuDataViewSortOption {
  label: string;
  value: string;
  direction?: NeuDataViewSortDirection;
}

export interface NeuDataViewPageEvent {
  page: number;
  pageSize: number;
}

