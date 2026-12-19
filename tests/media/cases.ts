export const data = ['red', 'blue', 'green'].map((color, index) => ({
  src:
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="120"><rect width="300" height="120" fill="' +
        color +
        '"/></svg>',
    ),
  alt: color,
  caption: index ? 'Photo ' + index : '',
}));
