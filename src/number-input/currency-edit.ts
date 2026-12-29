export interface CurrencySymbols {
  readonly decimal: string;
  readonly group: string;
  readonly minus: string;
  readonly plus: string;
  readonly digits: ReadonlyMap<string, string>;
  readonly removableAffixes: readonly string[];
}

// A pasted amount may carry an affix. Never join two numbers across a currency sign.
export function currencyDraft(
  raw: string,
  symbols: CurrencySymbols,
  precision: number,
): string | null {
  let text = raw.replace(/[\u200e\u200f\u061c]/gu, '').trim();
  if (!text) return raw === '' ? '' : null;
  for (const [digit, ascii] of symbols.digits) text = text.replaceAll(digit, ascii);
  text = text.replaceAll(symbols.minus, '-').replaceAll(symbols.plus, '+');
  for (const affix of symbols.removableAffixes) {
    if (!text.includes(affix)) continue;
    const sign = /^[+-]/.exec(text)?.[0] ?? '';
    const unsigned = text.slice(sign.length).trimStart();
    if (unsigned.startsWith(affix)) text = sign + unsigned.slice(affix.length).trimStart();
    else if (text.endsWith(affix)) text = text.slice(0, -affix.length).trimEnd();
    else return null;
    if (!text || text.includes(affix)) return null;
  }
  // Prefer valid pasted groups (1.234,56). Also accept a decimal keypad's ASCII dot.
  const { decimal, group } = symbols;
  if (decimal !== '.' && !text.includes(decimal) && /^[+-]?\d*\.\d*$/.test(text)) {
    if (group !== '.' || !/^[+-]?\d{1,3}\.\d{3}$/.test(text)) text = text.replace('.', decimal);
  }
  const [whole, fraction, extra] = text.split(decimal);
  if (extra !== undefined || /\s/.test(whole.replaceAll(group, ''))) return null;
  if (fraction !== undefined) {
    const digits = fraction.split(/[eE]/)[0];
    if (!precision || digits.length > precision || !/^\d*$/.test(digits)) return null;
  }
  return text;
}

// Map both ends of a selection by numeric content, skipping symbols and padding.
export function currencyOffset(text: string, offset: number, draft: string, decimal: string) {
  if (offset >= text.length) return draft.length;
  const prefix = text.slice(0, offset);
  const fraction = prefix.indexOf(decimal);
  const digits = (s: string) => s.match(/\p{Nd}/gu)?.length ?? 0;
  if (fraction >= 0) {
    const point = draft.indexOf(decimal);
    return point < 0
      ? draft.length
      : Math.min(draft.length, point + 1 + digits(prefix.slice(fraction)));
  }
  const sign = draft.startsWith('-') && offset > 0 ? 1 : 0;
  return Math.min(draft.length, sign + digits(prefix));
}
