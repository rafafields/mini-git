// Dibujo de una fila del historial: guía · grafo · hash · mensaje · ramas · autor · hace.

import type { Row, Ref } from './graph.ts';
import { strWidth, truncate, pad, graphemes, charWidth } from './width.ts';

// Colores de la propia terminal: texto por defecto, gris del tema y negrita para destacar.
// Las ramas llevan los colores ANSI que asigna git-graph, así que también siguen el tema.
export const C = {
  text: '39',
  dim: '90',
  guide: '90',
  em: '1',
};

export type RowOpts = {
  width: number;
  selected: boolean;
  compact: boolean;
  graphWidth: number;
  meta?: { author: string; when: string };
};

export type Seg = { t: string; sgr: string };

const AUTHOR_W = 8;
const WHEN_W = 7;

export function paint(segs: Seg[]): string {
  return segs.map((s) => (s.sgr && s.t ? `\x1b[${s.sgr}m${s.t}\x1b[0m` : s.t)).join('');
}

/** Ajusta una lista de segmentos a exactamente `width` columnas. */
export function fit(segs: Seg[], width: number): Seg[] {
  const out: Seg[] = [];
  let w = 0;
  for (const s of segs) {
    if (w >= width) break;
    const sw = strWidth(s.t);
    if (w + sw <= width) { out.push(s); w += sw; continue; }
    let t = '';
    for (const g of graphemes(s.t)) {
      const cw = charWidth(g);
      if (w + cw > width) break;
      t += g; w += cw;
    }
    out.push({ t, sgr: s.sgr });
    break;
  }
  if (w < width) out.push({ t: ' '.repeat(width - w), sgr: '' });
  return out;
}

export function shortRef(name: string): string {
  return name.replace(/^feature\//, 'f/').replace(/^patch\//, 'p/');
}

/** Ramas a mostrar: sin remotos que repiten una local, HEAD marcado aparte. */
export function visibleRefs(refs: Ref[]): Ref[] {
  const locals = new Set(refs.filter((r) => !r.remote && !r.tag).map((r) => r.name));
  return refs.filter((r) => !(r.remote && locals.has(r.name.replace(/^origin\//, ''))));
}

function refSegs(refs: Ref[], compact: boolean): Seg[] {
  let list = visibleRefs(refs);
  if (compact) list = list.slice(0, 1);
  const segs: Seg[] = [];
  for (const r of list) {
    const name = r.tag ? `⌂ ${r.name}` : compact ? shortRef(r.name) : r.name;
    segs.push({ t: '  ', sgr: '' }, { t: name, sgr: r.sgr ? `1;${r.sgr}` : `1;${C.text}` });
    if (r.head) segs.push({ t: '  ', sgr: '' }, { t: '◂ HEAD', sgr: `1;${C.em}` });
  }
  return segs;
}

export function renderRow(row: Row, o: RowOpts): string {
  const guide: Seg = o.selected ? { t: '◆  ', sgr: C.em } : { t: '│  ', sgr: C.guide };
  const graph: Seg[] = row.graph.map((c) => ({ t: c.ch, sgr: c.sgr }));
  const gw = row.graph.length;
  if (gw < o.graphWidth) graph.push({ t: ' '.repeat(o.graphWidth - gw), sgr: '' });
  const left: Seg[] = [guide, ...graph];
  if (!row.commit) return paint(fit(left, o.width));

  const c = row.commit;
  const hash: Seg[] = [{ t: '  ', sgr: '' }, { t: c.hash.slice(0, 7), sgr: o.selected ? C.em : C.dim }, { t: '  ', sgr: '' }];
  const right: Seg[] = [
    { t: '  ', sgr: '' },
    { t: pad(o.meta?.author ?? '', AUTHOR_W), sgr: C.dim },
  ];
  if (!o.compact) right.push({ t: ' ', sgr: '' }, { t: pad(o.meta?.when ?? '', WHEN_W, true), sgr: C.dim });

  const width = (segs: Seg[]) => segs.reduce((n, s) => n + strWidth(s.t), 0);
  const fixed = width(left) + width(hash) + width(right);
  let refs = refSegs(c.refs, o.compact);
  if (o.width - fixed - width(refs) < 8) refs = []; // sin sitio: el mensaje y el autor mandan
  const msgW = Math.max(0, o.width - fixed - width(refs));
  const msg: Seg = { t: pad(truncate(c.subject, msgW), msgW), sgr: o.selected ? `1;${C.em}` : C.text };

  if (fixed > o.width) {
    // Muy estrecho: guía, grafo, autor; lo demás no cabe.
    return paint(fit([...left, ...right], o.width));
  }
  return paint(fit([...left, ...hash, msg, ...refs, ...right], o.width));
}
