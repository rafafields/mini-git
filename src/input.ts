// Bytes del teclado y del ratón (modo raw, ratón SGR) → eventos del visor.

import type { Ev } from './state.ts';
import { isLightBackground } from './background.ts';

const CSI: Record<string, Ev> = {
  A: { k: 'up' }, B: { k: 'down' }, H: { k: 'top' }, F: { k: 'bottom' },
  '5~': { k: 'pageup' }, '6~': { k: 'pagedown' }, '1~': { k: 'top' }, '4~': { k: 'bottom' },
};

export function parseInput(buf: string): Ev[] {
  const out: Ev[] = [];
  let i = 0;
  while (i < buf.length) {
    const ch = buf[i];
    if (ch === '\x1b') {
      // Respuesta de la terminal (OSC): ESC ] n ; datos (BEL | ESC \). La 11 es el color de fondo.
      if (buf[i + 1] === ']') {
        const osc = /^\x1b\](\d+);([^\x07\x1b]*)(?:\x07|\x1b\\)/.exec(buf.slice(i));
        if (!osc) break; // llegó a medias: se descarta, para no leerla como teclas
        const light = osc[1] === '11' ? isLightBackground(osc[2]) : null;
        if (light !== null) out.push({ k: 'bg', light });
        i += osc[0].length;
        continue;
      }
      // Ratón SGR: ESC [ < b ; x ; y (M|m)
      const mouse = /^\x1b\[<(\d+);(\d+);(\d+)([Mm])/.exec(buf.slice(i));
      if (mouse) {
        const b = Number(mouse[1]);
        const y = Number(mouse[3]);
        if (mouse[4] === 'M') {
          if (b === 64) out.push({ k: 'wheel', dir: -1 });
          else if (b === 65) out.push({ k: 'wheel', dir: 1 });
          else if (b === 0) out.push({ k: 'click', row: y - 1 });
        }
        i += mouse[0].length;
        continue;
      }
      const csi = /^\x1b[\[O]([0-9;]*[A-Za-z~])/.exec(buf.slice(i));
      if (csi) {
        const ev = CSI[csi[1].replace(/^1;\d+/, '')] ?? CSI[csi[1]];
        if (ev) out.push(ev);
        i += csi[0].length;
        continue;
      }
      out.push({ k: 'esc' });
      i++;
      continue;
    }
    if (ch === '\x03') out.push({ k: 'quit' });
    else if (ch === '\r' || ch === '\n') out.push({ k: 'enter' });
    else if (ch === '\x7f' || ch === '\b') out.push({ k: 'backspace' });
    else if (ch >= ' ') {
      const cp = buf.codePointAt(i)!;
      const s = String.fromCodePoint(cp);
      out.push({ k: 'char', ch: s });
      i += s.length;
      continue;
    }
    i++;
  }
  return out;
}
