import type { NeuIconKey } from '../foundation/icons';
export type NeuMegaMenuOrientation = 'horizontal' | 'vertical';

interface NeuMegaMenuEntry {
  readonly key: string;
  readonly label: string;
  readonly icon?: NeuIconKey;
  readonly badge?: string | number;
  readonly active?: boolean;
  readonly disabled?: boolean;
  readonly visible?: boolean;
  readonly tooltip?: string;
  readonly data?: unknown;
}

type NeuMegaMenuDestination =
  | {
      readonly routerLink: string | unknown[];
      readonly url?: never;
      readonly target?: never;
      readonly rel?: never;
    }
  | {
      readonly url: string;
      readonly routerLink?: never;
      readonly target?: string;
      readonly rel?: string;
    };

type NeuMegaMenuCommand = (event: {
  originalEvent: Event;
  item: NeuMegaMenuItem | NeuMegaMenuLeaf;
}) => void;

export type NeuMegaMenuLeaf =
  | (NeuMegaMenuEntry &
      NeuMegaMenuDestination & {
        readonly kind: 'link';
        readonly command?: never;
        readonly panel?: never;
      })
  | (NeuMegaMenuEntry & {
      readonly kind: 'command';
      readonly command: NeuMegaMenuCommand;
      readonly url?: never;
      readonly routerLink?: never;
      readonly panel?: never;
    });

export interface NeuMegaMenuGroup {
  readonly key: string;
  readonly label?: string;
  readonly items: readonly NeuMegaMenuLeaf[];
}

export interface NeuMegaMenuColumn {
  readonly key: string;
  readonly groups: readonly NeuMegaMenuGroup[];
}

export interface NeuMegaMenuPanel {
  readonly columns: readonly NeuMegaMenuColumn[];
}

export type NeuMegaMenuItem =
  | (NeuMegaMenuEntry &
      NeuMegaMenuDestination & {
        readonly kind: 'link';
        readonly command?: never;
        readonly panel?: never;
      })
  | (NeuMegaMenuEntry & {
      readonly kind: 'command';
      readonly command: NeuMegaMenuCommand;
      readonly url?: never;
      readonly routerLink?: never;
      readonly panel?: never;
    })
  | (NeuMegaMenuEntry & {
      readonly kind: 'panel';
      readonly panel: NeuMegaMenuPanel;
      readonly url?: never;
      readonly routerLink?: never;
      readonly command?: never;
    });

/** Visual content only: the component retains ownership of the native link or button. */
export interface NeuMegaMenuItemTemplateContext {
  $implicit: NeuMegaMenuItem | NeuMegaMenuLeaf;
  index: number;
  level: 0 | 3;
  active: boolean;
}
