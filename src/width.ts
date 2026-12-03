// Ancho en columnas de terminal, por grafema.

const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const WIDE = /[ᄀ-ᅟ⺀-〾ぁ-㏿㐀-䶿一-鿿ꀀ-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦\u{20000}-\u{3FFFD}]/u;
const EMOJI = /\p{Emoji_Presentation}|️/u;
const ZERO = /^[\p{Mn}\p{Me}\p{Cf}\p{Cc}]+$/u;

export function graphemes(s: string): string[] {
  return Array.from(seg.segment(s), (x) => x.segment);
}

export function charWidth(g: string): number {
  if (ZERO.test(g)) return 0;
  if (EMOJI.test(g) || WIDE.test(g)) return 2;
  return 1;
}

export function strWidth(s: string): number {
  let w = 0;
  for (const g of graphemes(s)) w += charWidth(g);
  return w;
}

/** Recorta a `width` columnas como mucho; si recorta, termina en "…". */
export function truncate(s: string, width: number): string {
  if (width <= 0) return '';
  if (strWidth(s) <= width) return s;
  let out = '';
  let w = 0;
  for (const g of graphemes(s)) {
    const cw = charWidth(g);
    if (w + cw > width - 1) break;
    out += g;
    w += cw;
  }
  return out + '…';
}

/** Rellena con espacios hasta `width` (recortando si hace falta). */
export function pad(s: string, width: number, alignRight = false): string {
  const t = truncate(s, width);
  const fill = ' '.repeat(Math.max(0, width - strWidth(t)));
  return alignRight ? fill + t : t + fill;
}

/** Texto de git apto para pintar: tabuladores a 4 espacios y sin controles C0/C1 ni DEL. */
export function sanitize(s: string): string {
  return s.replace(/\t/g, '    ').replace(/[\x00-\x1f\x7f-\x9f]/g, '');
}
