import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strWidth, truncate } from '../src/width.ts';
import { renderRow } from '../src/row.ts';
import { parseGraphOutput } from '../src/graph.ts';
import { stripAnsi } from '../src/ansi.ts';

const vis = (s: string) => stripAnsi(s);

test('strWidth: anchos de caracteres', () => {
  assert.equal(strWidth('«Owner»'), 7);
  assert.equal(strWidth('añadir 🚀'), 9);
  assert.equal(strWidth('漢字'), 4);
  assert.equal(strWidth('é'), 1);
  assert.equal(strWidth('│ ● ┣━┛'), 7);
});

test('truncate termina en … sin pasarse del ancho', () => {
  assert.equal(truncate('feat(contacts): tabla larga', 12), 'feat(contac…');
  assert.equal(truncate('corto', 12), 'corto');
  assert.ok(strWidth(truncate('🚀🚀🚀🚀', 5)) <= 5);
  assert.equal(truncate('abc', 0), '');
});

test('la fila mide exactamente el ancho y el autor siempre se ve', () => {
  const row = parseGraphOutput(' ●  \x1efedcea7c8ee1\x1f (HEAD -> feature/6725-clients)\x1f feat(contacts): tabla, acciones, alta y detalle de contactos con un mensaje muy largo 🚀 «x»')[0];
  for (const width of [60, 80, 120, 200]) {
    const s = renderRow(row, { width, selected: false, compact: width < 100, graphWidth: 4, meta: { author: 'Rafa', when: '12 min' } });
    assert.equal(strWidth(vis(s)), width, `ancho ${width}`);
    assert.match(vis(s), /Rafa/);
  }
});

test('selección: ◆ y negrita; normal: │', () => {
  const row = parseGraphOutput(' ●  \x1eabc1234\x1f\x1f msg')[0];
  const o = { width: 80, compact: true, graphWidth: 2, meta: { author: 'Rafa', when: '1 h' } };
  assert.ok(vis(renderRow(row, { ...o, selected: true })).startsWith('◆'));
  assert.match(renderRow(row, { ...o, selected: true }), /\x1b\[1[;m]/);
  assert.ok(vis(renderRow(row, { ...o, selected: false })).startsWith('│'));
});

test('compacto: abrevia la rama, solo la primera, y quita "hace"', () => {
  const row = parseGraphOutput(' ●  \x1eabc1234\x1f (feature/6725-clients, patch/1)\x1f msg')[0];
  const s = vis(renderRow(row, { width: 80, selected: false, compact: true, graphWidth: 2, meta: { author: 'Rafa', when: '12 min' } }));
  assert.match(s, /f\/6725-clients/);
  assert.doesNotMatch(s, /p\/1|12 min/);
});

test('ancho: muestra "hace" y la marca de HEAD', () => {
  const row = parseGraphOutput(' ●  \x1eabc1234\x1f (HEAD -> develop, origin/develop)\x1f msg')[0];
  const s = vis(renderRow(row, { width: 140, selected: false, compact: false, graphWidth: 2, meta: { author: 'Rafa', when: '12 min' } }));
  assert.match(s, /develop  ◂ HEAD/);
  assert.doesNotMatch(s, /origin\/develop/);
  assert.match(s, /12 min$/);
});

test('fila de unión: guía y grafo, mismo ancho', () => {
  const row = parseGraphOutput(' ┣━┛')[0];
  const s = renderRow(row, { width: 50, selected: false, compact: false, graphWidth: 4 });
  assert.equal(strWidth(vis(s)), 50);
  assert.ok(vis(s).startsWith('│   ┣━┛'));
});

test('muy estrecho: no lanza y respeta el ancho', () => {
  const row = parseGraphOutput(' ●  \x1eabc1234\x1f (feature/x)\x1f msg')[0];
  for (const width of [10, 20, 30]) {
    const s = renderRow(row, { width, selected: true, compact: true, graphWidth: 2, meta: { author: 'Rafa', when: '1 h' } });
    assert.equal(strWidth(vis(s)), width);
  }
});

test('la interfaz hereda los colores de la terminal (sin truecolor propio)', () => {
  const [r] = parseGraphOutput(' ●  \x1eabc1234\x1f\x1f mensaje');
  for (const selected of [true, false]) {
    const out = renderRow(r, { width: 80, selected, compact: false, graphWidth: 4, meta: { author: 'Rafa', when: 'ayer' } });
    assert.doesNotMatch(out, /38;2;/);
  }
});
