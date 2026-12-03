import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGraphOutput } from '../src/graph.ts';
import { initState, reduce } from '../src/state.ts';
import { renderScreen, listHeight, type View } from '../src/screen.ts';
import { stripAnsi } from '../src/ansi.ts';
import { strWidth } from '../src/width.ts';
import type { Detail } from '../src/meta.ts';

const R = parseGraphOutput([
  ' \x1b[38;5;10m●\x1b[0m  \x1ea\x1f (\x1b[38;5;10mHEAD ->\x1b[0m \x1b[38;5;10mx\x1b[0m)\x1f uno',
  ' ┣━┛',
  ' ○  \x1eb\x1f (\x1b[38;5;13mdevelop\x1b[0m, \x1b[38;5;13morigin/develop\x1b[0m)\x1f dos',
  ' ●  \x1ec\x1f\x1f tres',
].join('\n'));
const view = (cols: number, rows: number): View => ({ cols, rows, meta: new Map([['a', { author: 'Rafa', at: 0 }]]), now: 60, detail: null, dirty: 2, lastRefresh: 57 });

test('dimensiones exactas en varios tamaños', () => {
  for (const [c, r] of [[120, 40], [80, 24], [30, 6], [10, 3]]) {
    const out = renderScreen(initState(R), view(c, r));
    assert.equal(out.length, r, `${c}x${r} filas`);
    for (const l of out) assert.equal(strWidth(stripAnsi(l)), c, `${c}x${r} ancho`);
  }
});

test('barra inferior con leyenda de ramas, ±2 y en vivo', () => {
  const out = renderScreen(initState(R), view(120, 20)).map(stripAnsi);
  assert.match(out.at(-2)!, /● x/);
  assert.match(out.at(-2)!, /● develop/);
  assert.doesNotMatch(out.at(-2)!, /origin/);
  assert.match(out.at(-2)!, /±2/);
  const hhmmss = new Date(57 * 1000).toTimeString().slice(0, 8);
  assert.ok(out.at(-2)!.includes(`en vivo · ${hhmmss}`), out.at(-2));
  assert.match(out.at(-1)!, /⏎ detalle/);
});

test('la leyenda usa el color de la rama', () => {
  const bar = renderScreen(initState(R), view(120, 20)).at(-2)!;
  assert.match(bar, /\x1b\[38;5;13m●/);
});

test('panel abierto muestra el detalle y encoge la lista', () => {
  const s = reduce(initState(R), { k: 'enter' }, 10);
  const det: Detail = { hash: 'a'.repeat(40), author: 'Rafa', date: 'jue 03 dic 10:00', subject: 'uno', body: ['cuerpo'], files: [{ kind: 'A', path: 'x.cs', add: 3, del: 0 }] };
  const v = { ...view(120, 30), detail: det };
  const out = renderScreen(s, v).map(stripAnsi).join('\n');
  assert.match(out, /◇  a{40}/);
  assert.match(out, /cuerpo/);
  assert.match(out, /A  x\.cs  \+3/);
  assert.match(out, /⏎ cerrar/);
  assert.equal(listHeight(s, v), 30 - 2 - 12); // panel = 40 % de 30
});

test('panel con pantalla baja: mínimo 9 líneas', () => {
  const s = reduce(initState(R), { k: 'enter' }, 10);
  assert.equal(listHeight(s, view(120, 20)), 20 - 2 - 9);
});

test('búsqueda: la línea de atajos muestra la consulta', () => {
  let s = reduce(initState(R), { k: 'slash' }, 10);
  s = reduce(s, { k: 'char', ch: 'd' }, 10);
  assert.match(stripAnsi(renderScreen(s, view(80, 10)).at(-1)!), /\/d/);
});

test('sin commits: mensaje en lugar de lista', () => {
  const out = renderScreen(initState([]), view(80, 10)).map(stripAnsi).join('\n');
  assert.match(out, /Aún no hay commits/);
});
