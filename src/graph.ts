// Ejecución y parseo de git-graph: el grafo (con colores por rama) y los campos de cada commit.

import { parseAnsi, stripAnsi, type Cell } from './ansi.ts';
import { sanitize } from './width.ts';

export type Ref = { name: string; sgr: string; head: boolean; tag: boolean; remote: boolean };
export type Commit = { hash: string; refs: Ref[]; subject: string };
export type Row = { graph: Cell[]; commit: Commit | null };

const RS = '\x1e';
const US = '\x1f';

export const GRAPH_FORMAT = `${RS}%H${US}%d${US}%s`;

export function graphArgs(n: number, model?: string): string[] {
  return [...(model ? ['--model', model] : []), '--style', 'thin', '--wrap', 'none', '--color', 'always', '-n', String(n), '--format', GRAPH_FORMAT];
}

export function parseGraphOutput(text: string): Row[] {
  const rows: Row[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (stripAnsi(line).trim() === '') continue;
    const at = line.indexOf(RS);
    const graphPart = at < 0 ? line : line.slice(0, at);
    const graph = trimCells(parseAnsi(graphPart));
    if (at < 0) {
      rows.push({ graph, commit: null });
      continue;
    }
    const [hash = '', refs = '', ...rest] = line.slice(at + 1).split(US);
    rows.push({
      graph,
      commit: { hash: stripAnsi(hash).trim(), refs: parseRefs(refs), subject: sanitize(stripAnsi(rest.join(US))).trim() },
    });
  }
  return rows;
}

function trimCells(cells: Cell[]): Cell[] {
  let end = cells.length;
  while (end > 0 && cells[end - 1].ch === ' ') end--;
  return cells.slice(0, end);
}

/** `%d` llega como " (HEAD -> rama, origin/develop, tag: v1)" con un color por ref. */
function parseRefs(raw: string): Ref[] {
  const cells = parseAnsi(raw);
  const plain = cells.map((c) => c.ch).join('');
  const open = plain.indexOf('(');
  const close = plain.lastIndexOf(')');
  if (open < 0 || close < open) return [];
  const refs: Ref[] = [];
  let i = open + 1;
  while (i < close) {
    let j = plain.indexOf(', ', i);
    if (j < 0 || j > close) j = close;
    let name = plain.slice(i, j);
    let start = i;
    if (name !== 'HEAD') { // "HEAD" a secas = HEAD separado: no es una rama
      let isHead = false;
      if (name.startsWith('HEAD -> ')) { isHead = true; name = name.slice(8); start += 8; }
      let tag = false;
      if (name.startsWith('tag: ')) { tag = true; name = name.slice(5); start += 5; }
      refs.push({ name: sanitize(name), sgr: cells[start]?.sgr ?? '', head: isHead, tag, remote: name.startsWith('origin/') });
    }
    i = j + 2;
  }
  return refs;
}
