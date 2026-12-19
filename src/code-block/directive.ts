import type { ObjectDirective } from 'vue';
import { writeClipboardText } from './neu-clipboard';
export type NeuCopyTextResult = 'copied' | 'failed';
export interface NeuCopyTextOptions {
  text: string;
  result?: (value: NeuCopyTextResult) => void;
}
type Binding = string | NeuCopyTextOptions;
const copy = new WeakMap<HTMLButtonElement, { value: Binding; dispose: () => void }>();
export const vNeuCopyText: ObjectDirective<HTMLButtonElement, Binding> = {
  mounted(el, b) {
    let attempt = 0;
    const click = async () => {
      const token = ++attempt;
      const value = copy.get(el)!.value;
      let result: NeuCopyTextResult = 'failed';
      try {
        const write = writeClipboardText(
          el.ownerDocument,
          typeof value === 'string' ? value : value.text,
        );
        if (write) {
          await write;
          result = 'copied';
        }
      } catch {}
      const current = copy.get(el)?.value;
      if (attempt === token && typeof current === 'object') current.result?.(result);
    };
    el.addEventListener('click', click);
    copy.set(el, {
      value: b.value,
      dispose() {
        attempt++;
        el.removeEventListener('click', click);
      },
    });
  },
  updated(el, b) {
    copy.get(el)!.value = b.value;
  },
  beforeUnmount(el) {
    copy.get(el)?.dispose();
    copy.delete(el);
  },
};
