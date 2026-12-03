// Dibujo de una fila del historial: guía · grafo · hash · mensaje · ramas · autor · hace.

import type { Row, Ref } from './graph.ts';
import { strWidth, truncate, pad, graphemes, charWidth } from './width.ts';

// Colores de la propia terminal: texto por defecto, gris del tema y negrita para destacar.
// Las ramas llevan los colores ANSI que asigna git-graph, así que también siguen el tema.
// Mensajes: blanco (37) en las filas normales, un punto por debajo del blanco brillante (97)
// de la fila seleccionada; su hash, en el verde del tema (32).
// Con fondo claro (ver setLightBackground) el blanco no se leería: se usa el texto por defecto.
const DARK = { msg: '37', msgSel: '1;97', nodeSelMain: '1;97' };
const LIGHT = { msg: '39', msgSel: '1;39', nodeSelMain: '1;39' };

export const C = {
  text: '39',
  dim: '90',
  guide: '90',
  em: '1',
  msg: '37',
  msgSel: '1;97',
  hashSel: '1;32',
  // Marca del commit seleccionado: verde, salvo en el carril de main (ya verde), donde va en blanco.
  nodeSel: '1;32',
  nodeSelMain: '1;97',
  // Detalle: tipo de cambio de cada fichero y líneas sumadas/quitadas.
  add: '32',
  del: '31',
  kind: { A: '1;32', M: '1;33', D: '1;31', R: '1;36' } as Record<string, string>,
};

/** Paleta según el fondo de la terminal: oscuro (por defecto) o claro. */
export function setLightBackground(light: boolean): void {
  Object.assign(C, light ? LIGHT : DARK);
}

/** Ramas que cuentan como main para el color de la marca de selección. */
const MAIN = /^(?:[^/]+\/)?(?:main|master|trunk)$/;

/** Color (SGR) del carril de main en estas filas: el de su ref local, si no el de la remota. */
export function mainSgr(rows: Row[]): string | undefined {
  const refs = rows.flatMap((r) => r.commit?.refs ?? []).filter((r) => !r.tag && r.sgr && MAIN.test(r.name));
  return (refs.find((r) => !r.remote) ?? refs[0])?.sgr;
}

export type RowOpts = {
  width: number;
  selected: boolean;
  compact: boolean;
  graphWidth: number;
  meta?: { author: string; when: string };
  /** Color del carril de main (ver mainSgr). */
  mainSgr?: string;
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

// Las uniones del grafo llevan flechas rellenas y pequeñas en vez de < y >.
const ARROWS: Record<string, string> = { '<': '◂', '>': '▸' };
// El commit seleccionado se marca cambiando su punto por un triángulo.
const NODES = new Set(['●', '○']);
export const SELECTED_NODE = '▶';

export function renderRow(row: Row, o: RowOpts): string {
  const margin: Seg = { t: ' ', sgr: '' };
  const graph: Seg[] = row.graph.map((c) =>
    o.selected && row.commit && NODES.has(c.ch)
      ? { t: SELECTED_NODE, sgr: o.mainSgr && c.sgr === o.mainSgr ? C.nodeSelMain : C.nodeSel }
      : { t: ARROWS[c.ch] ?? c.ch, sgr: c.sgr },
  );
  const gw = row.graph.length;
  if (gw < o.graphWidth) graph.push({ t: ' '.repeat(o.graphWidth - gw), sgr: '' });
  const left: Seg[] = [margin, ...graph];
  if (!row.commit) return paint(fit(left, o.width));

  const c = row.commit;
  const hash: Seg[] = [{ t: '  ', sgr: '' }, { t: c.hash.slice(0, 7), sgr: o.selected ? C.hashSel : C.dim }, { t: '  ', sgr: '' }];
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
  const msg: Seg = { t: pad(truncate(c.subject, msgW), msgW), sgr: o.selected ? C.msgSel : C.msg };

  if (fixed > o.width) {
    // Muy estrecho: guía, grafo, autor; lo demás no cabe.
    return paint(fit([...left, ...right], o.width));
  }
  return paint(fit([...left, ...hash, msg, ...refs, ...right], o.width));
}
