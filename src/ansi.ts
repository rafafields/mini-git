// Lectura de texto con secuencias ANSI de color (SGR), tal como las escribe git-graph.

export type Cell = { ch: string; sgr: string };

const SGR = /\x1b\[([0-9;]*)m/g;

/** Parte el texto en celdas (un carácter cada una) con el color SGR vigente.
 *  `\x1b[0m` (o `\x1b[m`) vuelve a "sin color". Otras secuencias se descartan. */
export function parseAnsi(s: string): Cell[] {
  const cells: Cell[] = [];
  let sgr = '';
  let last = 0;
  const push = (text: string) => {
    for (const ch of text) cells.push({ ch, sgr });
  };
  for (const m of s.matchAll(SGR)) {
    push(s.slice(last, m.index));
    const p = m[1];
    sgr = p === '' || p === '0' ? '' : p.replace(/^0;/, '');
    last = m.index! + m[0].length;
  }
  push(s.slice(last));
  return cells;
}

export function stripAnsi(s: string): string {
  return s.replace(/\x1b\[[0-9;?<>]*[A-Za-z]/g, '');
}
