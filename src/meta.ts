// Datos de los commits que git-graph no da: autor, fecha, detalle y cambios sin commitear.

import { sanitize } from './width.ts';

export type Meta = { author: string; at: number };
export type FileChange = { kind: 'A' | 'M' | 'D' | 'R'; path: string; add: number; del: number };
export type Detail = { hash: string; author: string; date: string; subject: string; body: string[]; files: FileChange[] };

const US = '\x1f';

// --no-optional-locks: status no toma .git/index.lock (no estorba a un git commit en otra pestaña).
export const STATUS_ARGS = ['--no-optional-locks', 'status', '--porcelain'];

export const META_ARGS = ['log', '--all', '--format=%H%x1f%an%x1f%at'];

export function detailArgs(hash: string): { show: string[]; numstat: string[]; nameStatus: string[] } {
  return {
    show: ['show', '-s', '--format=%H%x1f%an%x1f%at%x1f%s%x1f%b', hash],
    numstat: ['show', '--format=', '--numstat', '-M', hash],
    nameStatus: ['show', '--format=', '--name-status', '-M', hash],
  };
}

export function parseMeta(text: string): Map<string, Meta> {
  const map = new Map<string, Meta>();
  for (const line of text.split(/\r?\n/)) {
    const [hash, author, at] = line.split(US);
    if (hash && at) map.set(hash, { author: sanitize(author ?? ''), at: Number(at) });
  }
  return map;
}

export function relTime(at: number, now: number): string {
  const s = Math.max(0, now - at);
  const d = s / 86400;
  if (s < 60) return 'ahora';
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  if (d < 2) return 'ayer';
  if (d < 14) return `${Math.floor(d)} d`;
  if (d < 60) return `${Math.floor(d / 7)} sem`;
  if (d < 730) return `${Math.floor(d / 30)} mes`;
  return `${Math.floor(d / 365)} a`;
}

export function parseDetail(showText: string, numstatText: string, nameStatusText: string): Detail {
  const [hash = '', author = '', at = '', subject = '', ...bodyParts] = showText.split(US);
  const date = formatDate(Number(at));
  const body = bodyParts.join(US).replace(/\s+$/, '').split(/\r?\n/).filter((l, i, a) => l !== '' || (i > 0 && i < a.length - 1)).map(sanitize);
  const kinds = new Map<string, FileChange['kind']>();
  for (const line of lines(nameStatusText)) {
    const [k, ...paths] = line.split('\t');
    const kind = (k[0] === 'A' || k[0] === 'D' || k[0] === 'R' ? k[0] : 'M') as FileChange['kind'];
    kinds.set(paths[paths.length - 1], kind);
  }
  const files: FileChange[] = [];
  for (const line of lines(numstatText)) {
    const [a, d, ...rest] = line.split('\t');
    const path = rest[rest.length - 1];
    files.push({ kind: kinds.get(path) ?? 'M', path: sanitize(path ?? ''), add: num(a), del: num(d) });
  }
  return { hash: hash.trim(), author: sanitize(author), date, subject: sanitize(subject), body: body.length === 1 && body[0] === '' ? [] : body, files };
}

export function parseDirty(porcelain: string): number {
  return lines(porcelain).length;
}

function lines(text: string): string[] {
  return text.split(/\r?\n/).filter((l) => l.trim() !== '');
}

function num(s: string): number {
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "jue 3 dic 10:00" en hora local (git escribe las fechas en inglés). */
export function formatDate(at: number): string {
  if (!Number.isFinite(at) || at <= 0) return '';
  const d = new Date(at * 1000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]} ${hh}:${mm}`;
}
