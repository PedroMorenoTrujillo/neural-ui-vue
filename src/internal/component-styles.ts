import { onBeforeMount, onUnmounted, useSSRContext } from 'vue';

interface Entry {
  style: HTMLStyleElement;
  users: number;
}
const sheets = new WeakMap<Document, Map<string, Entry>>();

// The reference registers unscoped component CSS for the lifetime of its hosts.
// Programmatically opened overlays can share these selectors.
export function useComponentStyles(name: string, css: string) {
  if (typeof document === 'undefined') {
    const context = useSSRContext<{ neuStyles?: Map<string, string> }>();
    if (context) (context.neuStyles ??= new Map()).set(name, css);
    return;
  }
  const doc = document;
  let map = sheets.get(doc);
  if (!map) {
    map = new Map();
    sheets.set(doc, map);
  }
  const styles = map;
  onBeforeMount(() => {
    let entry = styles.get(name);
    if (!entry) {
      const style =
        doc.head.querySelector<HTMLStyleElement>('style[data-neu-style="' + name + '"]') ??
        doc.createElement('style');
      style.dataset.neuStyle = name;
      if (style.textContent !== css) style.textContent = css;
      if (!style.isConnected) doc.head.append(style);
      entry = { users: 0, style };
      styles.set(name, entry);
    }
    entry.users++;
  });
  onUnmounted(() => {
    const entry = styles.get(name);
    if (entry && --entry.users === 0) {
      entry.style.remove();
      styles.delete(name);
    }
  });
}
