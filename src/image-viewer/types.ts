export interface NeuImageViewerItem {
  src: string;
  /** Required; an empty string marks decorative media. */
  alt: string;
  caption?: string;
}
export type NeuGalleryItem = NeuImageViewerItem;

export interface NeuGalleryItemContext {
  $implicit: NeuGalleryItem;
  index: number;
  active: boolean;
}

export interface NeuGalleryCaptionContext {
  $implicit: NeuGalleryItem;
  index: number;
}

export interface GalleryHost {
  items(): readonly NeuGalleryItem[];
  index(): number;
  navigate(direction: -1 | 1): void;
  canNavigate(direction: -1 | 1): boolean;
  maxZoom(): number;
  labels(): {
    toolbar: string;
    zoomIn: string;
    zoomOut: string;
    rotateLeft: string;
    rotateRight: string;
    flipHorizontal: string;
    flipVertical: string;
    reset: string;
    close: string;
    previous: string;
    next: string;
    download: string;
  };
  captionTemplate(): import('vue').Slot<NeuGalleryCaptionContext> | undefined;
  onZoom(value: number): void;
  onRotation(value: number): void;
  onFlip(value: { x: number; y: number }): void;
  onImageError(index: number): void;
  readonly gallery: true;
}
