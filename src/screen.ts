// Composición de la pantalla completa: historial, panel de detalle, barra y atajos.

import type { State } from './state.ts';
import type { Detail, Meta } from './meta.ts';
import { relTime } from './meta.ts';
import { renderRow, paint, fit, visibleRefs, shortRef, mainSgr, C, type Seg } from './row.ts';
import { strWidth } from './width.ts';

export type View = {
  cols: number;
  rows: number;
  meta: Map<string, Meta>;
  now: number; // segundos unix
  detail: Detail | null;
  dirty: number;
  lastRefresh: number; // segundos unix
  loading?: boolean; // antes de la primera carga
  notice?: string; // aviso (git-graph falló…) en lugar de la leyenda
};

const PANEL_MIN = 9; // separador + 8 líneas
const panelSize = (rows: number) => Math.max(PANEL_MIN, Math.floor(rows * 0.4));
const BOTTOM = 2; // barra + atajos

export function listHeight(s: State, v: View): number {
  return Math.max(1, v.rows - BOTTOM - (s.open ? panelSize(v.rows) : 0));
}

export function renderScreen(s: State, v: View): string[] {
  const compact = v.cols < 100;
  const bottomN = Math.min(BOTTOM, v.rows);
  const panelN = s.open ? Math.min(panelSize(v.rows), Math.max(0, v.rows - bottomN - 1)) : 0;
  const listN = Math.max(0, v.rows - bottomN - panelN);

  const lines: string[] = [];
  lines.push(...renderList(s, v, listN, compact));
  if (panelN > 0) lines.push(...renderPanel(s, v, panelN));
  const bottom = [renderBar(s, v, listN, compact), renderKeys(s, v, compact)];
  lines.push(...bottom.slice(BOTTOM - bottomN));
  return lines;
}

function renderList(s: State, v: View, n: number, compact: boolean): string[] {
  const out: string[] = [];
  if (s.rows.length === 0) {
    for (let i = 0; i < n; i++) out.push(paint(fit(i === 0 ? [{ t: v.loading ? '   cargando…' : '   Aún no hay commits', sgr: C.dim }] : [], v.cols)));
    return out;
  }
  const graphWidth = s.rows.reduce((w, r) => Math.max(w, r.graph.length), 0);
  const main = mainSgr(s.rows);
  for (let i = 0; i < n; i++) {
    const row = s.rows[s.scroll + i];
    if (!row) { out.push(' '.repeat(v.cols)); continue; }
    const m = row.commit ? v.meta.get(row.commit.hash) : undefined;
    out.push(renderRow(row, {
      width: v.cols,
      selected: s.scroll + i === s.sel,
      compact,
      graphWidth,
      meta: m ? { author: m.author, when: relTime(m.at, v.now) } : undefined,
      mainSgr: main,
    }));
  }
  return out;
}

function renderPanel(s: State, v: View, n: number): string[] {
  const c = s.rows[s.sel]?.commit;
  const d = v.detail && c && v.detail.hash.startsWith(c.hash.slice(0, 7)) ? v.detail : null;
  const content: Seg[][] = [];
  const refs: Seg[] = c ? visibleRefs(c.refs).flatMap((r) => [{ t: '  ', sgr: '' }, { t: r.tag ? `⌂ ${r.name}` : r.name, sgr: `1;${r.sgr || C.text}` }]) : [];
  // Cabecera: hash en el verde de la selección, autor en blanco, fecha apagada, ramas con su color.
  content.push([
    { t: '◇  ', sgr: C.hashSel },
    { t: d?.hash ?? c?.hash ?? '', sgr: C.hashSel },
    ...(d
      ? [{ t: `  ${d.author}`, sgr: C.msg }, { t: ` · ${d.date}`, sgr: C.dim }]
      : [{ t: '  cargando…', sgr: C.dim }]),
    ...refs,
  ]);
  content.push([{ t: '│  ', sgr: C.guide }, { t: d?.subject ?? c?.subject ?? '', sgr: C.msgSel }]);
  if (d) {
    for (const b of d.body) content.push([{ t: '│  ', sgr: C.guide }, { t: b, sgr: C.msg }]);
    if (d.files.length) content.push([{ t: '│', sgr: C.guide }]);
    for (const f of d.files) {
      const lines: Seg[] = [{ t: '  ', sgr: '' }];
      if (f.add) lines.push({ t: `+${f.add}`, sgr: C.add });
      if (f.add && f.del) lines.push({ t: ' ', sgr: '' });
      if (f.del) lines.push({ t: `−${f.del}`, sgr: C.del });
      if (!f.add && !f.del) lines.push({ t: '+0', sgr: C.dim });
      content.push([
        { t: '│  ', sgr: C.guide },
        { t: `${f.kind}  `, sgr: C.kind[f.kind[0]] ?? `1;${C.dim}` },
        { t: f.path, sgr: C.msg },
        ...lines,
      ]);
    }
  }
  const room = n - 1;
  const shown = content.slice(0, room);
  if (content.length > room && room > 0) {
    const rest = content.length - room + 1;
    shown[room - 1] = [{ t: '│  ', sgr: C.guide }, { t: `… ${rest} líneas más`, sgr: C.dim }];
  }
  if (shown.length > 1) shown[shown.length - 1] = [{ t: '└  ', sgr: C.guide }, ...shown[shown.length - 1].slice(1)];
  const out = [paint([{ t: '─'.repeat(v.cols), sgr: C.guide }])];
  for (let i = 0; i < room; i++) out.push(paint(fit(shown[i] ?? [], v.cols)));
  return out;
}

function renderBar(s: State, v: View, listN: number, compact: boolean): string {
  const seen = new Map<string, string>();
  for (const r of s.rows.slice(s.scroll, s.scroll + Math.max(listN, 1))) {
    for (const ref of visibleRefs(r.commit?.refs ?? [])) {
      if (ref.tag || ref.remote || seen.has(ref.name)) continue;
      seen.set(ref.name, ref.sgr);
    }
  }
  const right: Seg[] = [];
  if (v.dirty > 0) right.push({ t: `±${v.dirty}   `, sgr: C.text });
  const at = new Date(v.lastRefresh * 1000).toTimeString().slice(0, 8);
  right.push({ t: '●', sgr: C.text }, { t: compact ? ' en vivo' : ` en vivo · ${at}`, sgr: C.dim });
  const rightW = right.reduce((n, x) => n + strWidth(x.t), 0);

  const legend: Seg[] = [{ t: '   ', sgr: '' }];
  for (const [name, sgr] of seen) {
    const label = compact ? shortRef(name) : name.replace(/^feature\//, '');
    legend.push({ t: '●', sgr: sgr || C.text }, { t: ` ${label}   `, sgr: C.dim });
  }
  if (v.notice) legend.splice(1, legend.length, { t: '▲ ', sgr: C.em }, { t: v.notice, sgr: C.text });
  const leftW = Math.max(0, v.cols - rightW - 1);
  return paint([...fit(legend, leftW), ...fit([{ t: ' ', sgr: '' }, ...right], v.cols - leftW)]);
}

function renderKeys(s: State, v: View, compact: boolean): string {
  if (s.searching) {
    return paint(fit([{ t: '   /', sgr: `1;${C.em}` }, { t: s.query, sgr: C.em }, { t: '▏', sgr: C.text }, { t: '   ⏎ siguiente   esc salir de la búsqueda', sgr: C.dim }], v.cols));
  }
  const keys: [string, string][] = [['↑↓', 'mover'], ['⏎', s.open ? 'cerrar' : 'detalle'], ['/', 'buscar']];
  if (!compact) keys.push(['@', 'HEAD']);
  keys.push(['q', 'salir']);
  const segs: Seg[] = [{ t: '   ', sgr: '' }];
  for (const [k, l] of keys) segs.push({ t: k, sgr: `1;${C.text}` }, { t: ` ${l}   `, sgr: C.dim });
  return paint(fit(segs, v.cols));
}
