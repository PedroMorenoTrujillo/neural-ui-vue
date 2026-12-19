import { shallowRef, getCurrentInstance, type App } from 'vue';
export class InternalNeuOverlayStack {
  private readonly document = globalThis.document;
  private readonly browser = typeof window !== 'undefined';
  private readonly owners = shallowRef<Array<{ readonly owner: object; readonly priority: number }>>([]);
  private previousHtmlOverflow = '';
  private previousBodyOverflow = '';

  activate(owner: object, priority = 1): () => void {
    const owners = this.owners.value;
    if (!this.browser || owners.some((entry) => entry.owner === owner)) return () => undefined;

    if (owners.length === 0) {
      this.previousHtmlOverflow = this.document.documentElement.style.overflow;
      this.previousBodyOverflow = this.document.body.style.overflow;
      this.document.documentElement.style.overflow = 'hidden';
      this.document.body.style.overflow = 'hidden';
    }
    this.owners.value = [...owners, { owner, priority }];

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      const owners = this.owners.value;
      let index = -1;
      for (let candidate = owners.length - 1; candidate >= 0; candidate -= 1) {
        if (owners[candidate]?.owner === owner) {
          index = candidate;
          break;
        }
      }
      if (index >= 0) {
        this.owners.value = [...owners.slice(0, index), ...owners.slice(index + 1)];
      }
      if (owners.length === 0 || (index >= 0 && owners.length === 1)) {
        this.document.documentElement.style.overflow = this.previousHtmlOverflow;
        this.document.body.style.overflow = this.previousBodyOverflow;
      }
      const onDeactivated = (
        owner as {
          onNeuOverlayDeactivated?: (nextOwner: object | undefined) => void;
        }
      ).onNeuOverlayDeactivated;
      onDeactivated?.call(owner, this.topOwner());
    };
  }

  isTop(owner: object): boolean {
    return this.topOwner() === owner;
  }

  private topOwner(): object | undefined {
    let top: { readonly owner: object; readonly priority: number } | undefined;
    for (const entry of this.owners.value) {
      if (!top || entry.priority >= top.priority) top = entry;
    }
    return top?.owner;
  }
}

const stacks = new WeakMap<App, InternalNeuOverlayStack>();
export function useOverlayStack() {
  const app = getCurrentInstance()!.appContext.app;
  if (!stacks.has(app)) stacks.set(app, new InternalNeuOverlayStack());
  return stacks.get(app)!;
}
