export function useScrollBlock() {
  let restore: (() => void) | undefined;
  function enable() {
    if (typeof window === 'undefined' || restore) return;
    const root = document.documentElement;
    const cls = 'cdk-global-scrollblock';
    if (
      root.classList.contains(cls) ||
      (root.scrollHeight <= root.clientHeight && root.scrollWidth <= root.clientWidth)
    )
      return;
    const { left, top } = root.style;
    const { scrollX, scrollY } = window;
    root.style.left = -scrollX + 'px';
    root.style.top = -scrollY + 'px';
    root.classList.add(cls);
    restore = () => {
      root.style.left = left;
      root.style.top = top;
      root.classList.remove(cls);
      window.scroll({ left: scrollX, top: scrollY, behavior: 'instant' });
    };
  }
  return {
    enable,
    disable() {
      restore?.();
      restore = undefined;
    },
  };
}
