export interface NeuCarouselResponsiveOption { breakpoint: string | number; numVisible: number; numScroll?: number; }
export interface NeuCarouselItemContext<T> { $implicit: T; index: number; }
export interface NeuCarouselPageEvent { page: number; first: number; }
