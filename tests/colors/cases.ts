export const data = '#e0cc00';
if (typeof window !== 'undefined')
  Object.assign(window, {
    EyeDropper: class {
      async open() {
        if (window.fail) throw Error('failed');
        return { sRGBHex: '#667799' };
      }
    },
  });
