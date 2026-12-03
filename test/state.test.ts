import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGraphOutput } from '../src/graph.ts';
import { initState, reduce, withRows } from '../src/state.ts';

const R = parseGraphOutput([' ●  \x1ea\x1f (HEAD -> x)\x1f uno', ' ┣━┛', ' ○  \x1eb\x1f\x1f dos', ' ●  \x1ec\x1f\x1f tres'].join('\n'));
const hashAt = (rows: typeof R, i: number) => rows[i].commit!.hash;

test('initState selecciona HEAD', () => {
  const rows = parseGraphOutput([' ●  \x1ea\x1f\x1f uno', ' ●  \x1eb\x1f (HEAD -> y)\x1f dos'].join('\n'));
  assert.equal(hashAt(rows, initState(rows).sel), 'b');
});

test('down salta la fila de unión; up vuelve', () => {
  let s = reduce(initState(R), { k: 'down' }, 10);
  assert.equal(hashAt(R, s.sel), 'b');
  s = reduce(s, { k: 'up' }, 10);
  assert.equal(hashAt(R, s.sel), 'a');
});

test('enter y click sobre seleccionada alternan el panel; click en otra selecciona', () => {
  let s = initState(R);
  s = reduce(s, { k: 'enter' }, 10); assert.equal(s.open, true);
  s = reduce(s, { k: 'click', row: 0 }, 10); assert.equal(s.open, false);
  s = reduce(s, { k: 'click', row: 3 }, 10);
  assert.equal(hashAt(R, s.sel), 'c');
  assert.equal(s.open, false);
});

test('click en fila de unión no cambia nada', () => {
  const s = reduce(initState(R), { k: 'click', row: 1 }, 10);
  assert.equal(hashAt(R, s.sel), 'a');
});

test('esc cierra el panel', () => {
  let s = reduce(initState(R), { k: 'enter' }, 10);
  s = reduce(s, { k: 'esc' }, 10);
  assert.equal(s.open, false);
});

test('scroll mantiene la selección visible', () => {
  const many = parseGraphOutput(Array.from({ length: 30 }, (_, i) => ` ●  \x1eh${i}\x1f\x1f m${i}`).join('\n'));
  let s = initState(many);
  for (let i = 0; i < 12; i++) s = reduce(s, { k: 'down' }, 5);
  assert.equal(s.sel, 12);
  assert.ok(s.sel >= s.scroll && s.sel < s.scroll + 5);
  s = reduce(s, { k: 'top' }, 5);
  assert.equal(s.scroll, 0);
});

test('withRows mantiene la selección por hash', () => {
  const s = reduce(initState(R), { k: 'down' }, 10);
  const nuevo = parseGraphOutput([' ●  \x1enew\x1f\x1f cero', ' ●  \x1ea\x1f\x1f uno', ' ┣━┛', ' ○  \x1eb\x1f\x1f dos'].join('\n'));
  assert.equal(hashAt(nuevo, withRows(s, nuevo).sel), 'b');
});

test('withRows: commit desaparecido → el más cercano, sin error', () => {
  let s = initState(R); s = reduce(s, { k: 'bottom' }, 10);
  assert.equal(hashAt(R, s.sel), 'c');
  const corto = parseGraphOutput(' ●  \x1ea\x1f\x1f uno');
  assert.equal(hashAt(corto, withRows(s, corto).sel), 'a');
});

test('búsqueda por texto (sin mayúsculas)', () => {
  let s = reduce(initState(R), { k: 'slash' }, 10);
  assert.equal(s.searching, true);
  for (const ch of 'TRES') s = reduce(s, { k: 'char', ch }, 10);
  s = reduce(s, { k: 'enter' }, 10);
  assert.equal(hashAt(R, s.sel), 'c');
  s = reduce(s, { k: 'esc' }, 10);
  assert.equal(s.searching, false);
});

test('búsqueda por autor', () => {
  let s = { ...initState(R), authors: new Map([['b', 'Irene']]) };
  s = reduce(s, { k: 'slash' }, 10);
  for (const ch of 'irene') s = reduce(s, { k: 'char', ch }, 10);
  s = reduce(s, { k: 'enter' }, 10);
  assert.equal(hashAt(R, s.sel), 'b');
});

test('q sale; con búsqueda abierta, q se escribe', () => {
  assert.equal(reduce(initState(R), { k: 'quit' }, 10).quit, true);
  let s = reduce(initState(R), { k: 'slash' }, 10);
  s = reduce(s, { k: 'char', ch: 'q' }, 10);
  assert.equal(s.query, 'q');
  assert.equal(s.quit, false);
});

test('rueda mueve 3 commits', () => {
  const many = parseGraphOutput(Array.from({ length: 10 }, (_, i) => ` ●  \x1eh${i}\x1f\x1f m${i}`).join('\n'));
  assert.equal(reduce(initState(many), { k: 'wheel', dir: 1 }, 5).sel, 3);
});

test('sin commits no lanza', () => {
  assert.doesNotThrow(() => reduce(initState([]), { k: 'down' }, 10));
  assert.doesNotThrow(() => withRows(initState([]), []));
});
