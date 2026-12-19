export interface NeuCommandBase {
  readonly id: string;
  readonly label: string;
  readonly description?: string;
  readonly icon?: string;
  readonly keywords?: readonly string[];
  readonly group?: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
}

export interface NeuCommandAction extends NeuCommandBase {
  readonly kind: 'action';
  readonly routerLink?: never;
  readonly href?: never;
  readonly target?: never;
  readonly action?: never;
}

export interface NeuCommandRouterLink extends NeuCommandBase {
  readonly kind: 'router';
  readonly routerLink: string | readonly unknown[];
  readonly href?: never;
  readonly target?: never;
  readonly action?: never;
}

export interface NeuCommandLink extends NeuCommandBase {
  readonly kind: 'link';
  readonly href: string;
  readonly target?: string;
  readonly routerLink?: never;
  readonly action?: never;
}

export type NeuCommand = NeuCommandAction | NeuCommandRouterLink | NeuCommandLink;

export interface NeuCommandPaletteItemContext {
  readonly $implicit: NeuCommand;
  readonly index: number;
}
