import { parseFragment, serialize, type DefaultTreeAdapterMap } from 'parse5';
import {
  VOID_ELEMENTS,
  VALID_ELEMENTS,
  VALID_ATTRS,
  URI_ATTRS,
  omitChildren,
  SAFE_TARGET_REGEXP,
  OPENER_TOKEN_REGEXP,
  NOOPENER_TOKEN_REGEXP,
  HTML_SPACE_REGEXP,
} from './html-policy';
import { safeUrl } from './url';

function encode(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replace(/[^#-~ |!]/gu, (c) => '&#' + c.codePointAt(0) + ';')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function attributes(node: DefaultTreeAdapterMap['element']) {
  const target = node.attrs.find((a) => a.name === 'target')?.value;
  let protect =
    (node.tagName === 'a' || node.tagName === 'area') && !!target && !SAFE_TARGET_REGEXP.test(target);
  let result = '';
  for (const attr of node.attrs) {
    const name = attr.prefix ? attr.prefix + ':' + attr.name : attr.name;
    const key = name.toLowerCase();
    if (!Object.hasOwn(VALID_ATTRS, key)) continue;
    let value = Object.hasOwn(URI_ATTRS, key) ? safeUrl(attr.value) : attr.value;
    if (key === 'rel') {
      const add = protect && !NOOPENER_TOKEN_REGEXP.test(value);
      protect = false;
      if (add || OPENER_TOKEN_REGEXP.test(value)) {
        const tokens = value.split(HTML_SPACE_REGEXP).filter((t) => t && !OPENER_TOKEN_REGEXP.test(t));
        if (add) tokens.push('noopener');
        if (!tokens.length) continue;
        value = tokens.join(' ');
      }
    }
    result += ' ' + name + '="' + encode(value) + '"';
  }
  return protect ? result + ' rel="noopener"' : result;
}

// Use the same inert HTML parser for server rendering and hydration.
export function sanitize(html: string) {
  if (!html) return '';
  let tree = parseFragment(html);
  for (let attempts = 0; ; attempts++) {
    const next = serialize(tree);
    if (next === html) break;
    if (attempts === 4) throw new Error('Unstable HTML');
    html = next;
    tree = parseFragment(html);
  }
  const stack: (DefaultTreeAdapterMap['childNode'] | string)[] = [...tree.childNodes].reverse();
  let result = '';
  while (stack.length) {
    const node = stack.pop()!;
    if (typeof node === 'string') {
      result += node;
      continue;
    }
    if ('value' in node) {
      result += encode(node.value);
      continue;
    }
    if (!('tagName' in node)) continue;
    const tag = node.tagName.toLowerCase();
    if (Object.hasOwn(omitChildren, tag)) continue;
    if (Object.hasOwn(VALID_ELEMENTS, tag)) {
      result += '<' + tag + attributes(node) + '>';
      if (!Object.hasOwn(VOID_ELEMENTS, tag)) stack.push('</' + tag + '>');
    }
    for (let i = node.childNodes.length - 1; i >= 0; i--) stack.push(node.childNodes[i]);
  }
  return result;
}
