// Estado del visor y su respuesta a cada tecla o gesto. Puro: sin E/S.

import type { Row } from './graph.ts';

export type State = {
  rows: Row[];
  sel: number;
  open: boolean;
  scroll: number;
  query: string;
  searching: boolean;
  quit: boolean;
  authors: Map<string, string>; // hash → autor, para buscar por autor
};

export type Ev =
  | { k: 'up' | 'down' | 'top' | 'bottom' | 'head' | 'enter' | 'esc' | 'quit' | 'slash' | 'backspace' | 'pageup' | 'pagedown' }
  | { k: 'char'; ch: string }
  | { k: 'click'; row: number }
  | { k: 'wheel'; dir: 1 | -1 }
  // Fondo de la terminal, de la respuesta a OSC 11; lo atiende main.ts (la paleta), no el estado.
  | { k: 'bg'; light: boolean };

const commitIdx = (rows: Row[]) => rows.flatMap((r, i) => (r.commit ? [i] : []));

export function initState(rows: Row[]): State {
  const head = rows.findIndex((r) => r.commit?.refs.some((x) => x.head));
  const first = rows.findIndex((r) => r.commit);
  return { rows, sel: head >= 0 ? head : Math.max(0, first), open: false, scroll: 0, query: '', searching: false, quit: false, authors: new Map() };
}

/** Mueve la selección `delta` commits (saltando filas de unión). */
function move(s: State, delta: number): State {
  const idx = commitIdx(s.rows);
  if (idx.length === 0) return s;
  const at = Math.max(0, idx.indexOf(s.sel));
  const to = idx[Math.min(idx.length - 1, Math.max(0, at + delta))];
  return { ...s, sel: to };
}

function clampScroll(s: State, viewH: number): State {
  const h = Math.max(1, viewH);
  let scroll = s.scroll;
  if (s.sel < scroll) scroll = s.sel;
  if (s.sel >= scroll + h) scroll = s.sel - h + 1;
  scroll = Math.max(0, Math.min(scroll, Math.max(0, s.rows.length - h)));
  return scroll === s.scroll ? s : { ...s, scroll };
}

function matches(r: Row, q: string, authors: Map<string, string>): boolean {
  const c = r.commit;
  if (!c) return false;
  return `${c.hash} ${c.subject} ${authors.get(c.hash) ?? ''}`.toLowerCase().includes(q);
}

function findNext(s: State): State {
  const q = s.query.toLowerCase();
  if (!q) return s;
  const n = s.rows.length;
  for (let k = 1; k <= n; k++) {
    const i = (s.sel + k) % n;
    if (matches(s.rows[i], q, s.authors)) return { ...s, sel: i };
  }
  return s;
}

export function reduce(s: State, e: Ev, viewH: number): State {
  return clampScroll(step(s, e, viewH), viewH);
}

function step(s: State, e: Ev, viewH: number): State {
  if (e.k === 'quit') return { ...s, quit: true };

  if (s.searching) {
    if (e.k === 'char') return { ...s, query: s.query + e.ch };
    if (e.k === 'backspace') return { ...s, query: s.query.slice(0, -1) };
    if (e.k === 'enter') return findNext(s);
    if (e.k === 'esc') return { ...s, searching: false };
    // flechas y ratón siguen funcionando mientras se busca
  }

  switch (e.k) {
    case 'char':
      switch (e.ch) {
        case 'j': return move(s, 1);
        case 'k': return move(s, -1);
        case 'g': return move(s, -Infinity);
        case 'G': return move(s, Infinity);
        case '@': return step(s, { k: 'head' }, viewH);
        case 'q': return { ...s, quit: true };
        case '/': return { ...s, searching: true, query: '' };
        case 'n': return findNext(s);
      }
      return s;
    case 'up': return move(s, -1);
    case 'down': return move(s, 1);
    case 'top': return move(s, -Infinity);
    case 'bottom': return move(s, Infinity);
    case 'pageup': return move(s, -Math.max(1, viewH - 1));
    case 'pagedown': return move(s, Math.max(1, viewH - 1));
    case 'wheel': return move(s, 3 * e.dir);
    case 'head': {
      const i = s.rows.findIndex((r) => r.commit?.refs.some((x) => x.head));
      return i >= 0 ? { ...s, sel: i } : s;
    }
    case 'enter': return s.rows[s.sel]?.commit ? { ...s, open: !s.open } : s;
    case 'esc': return { ...s, open: false };
    case 'slash': return { ...s, searching: true, query: '' };
    case 'click': {
      if (!s.rows[e.row]?.commit) return s;
      return e.row === s.sel ? { ...s, open: !s.open } : { ...s, sel: e.row };
    }
  }
  return s;
}

/** Tras un refresco: misma selección por hash; si desapareció, el commit más cercano por posición. */
export function withRows(s: State, rows: Row[]): State {
  const hash = s.rows[s.sel]?.commit?.hash;
  let sel = hash ? rows.findIndex((r) => r.commit?.hash === hash) : -1;
  if (sel < 0) {
    const idx = commitIdx(rows);
    sel = idx.length ? idx.reduce((best, i) => (Math.abs(i - s.sel) < Math.abs(best - s.sel) ? i : best), idx[0]) : 0;
  }
  // Arriba del todo se queda arriba: así un commit nuevo aparece a la vista.
  const scroll = s.scroll === 0 ? 0 : Math.max(0, s.scroll + (sel - s.sel));
  return { ...s, rows, sel, scroll };
}
