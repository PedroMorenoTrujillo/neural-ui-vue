export interface NeuDashboardTileConfig {
  /** Stable unique identifier used to match projected content with a tile. */
  id: string;
  /** Number of grid columns occupied by the tile. Defaults to 1. */
  cols?: number;
  /** Number of grid rows occupied by the tile. Defaults to 1. */
  rows?: number;
  /** Optional title rendered inside the drag handle. */
  title?: string;
}

