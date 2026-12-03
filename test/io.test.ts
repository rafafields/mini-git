import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { parseInput } from '../src/input.ts';
import { isLightBackground } from '../src/background.ts';
import { debounce, watchRepo } from '../src/watch.ts';
import { findRepo, run } from '../src/git.ts';

test('parseInput: flechas, enter, esc, letras', () => {
  assert.deepEqual(parseInput('\x1b[B\r'), [{ k: 'down' }, { k: 'enter' }]);
  assert.deepEqual(parseInput('\x1b[A\x1b[5~\x1b[6~'), [{ k: 'up' }, { k: 'pageup' }, { k: 'pagedown' }]);
  assert.deepEqual(parseInput('\x1b'), [{ k: 'esc' }]);
  assert.deepEqual(parseInput('jq/'), [{ k: 'char', ch: 'j' }, { k: 'char', ch: 'q' }, { k: 'char', ch: '/' }]);
  assert.deepEqual(parseInput('\x7f\b'), [{ k: 'backspace' }, { k: 'backspace' }]);
  assert.deepEqual(parseInput('\x1b[H\x1b[F'), [{ k: 'top' }, { k: 'bottom' }]);
});

test('parseInput: ratón SGR (clic y rueda) y Ctrl+C', () => {
  assert.deepEqual(parseInput('\x1b[<0;10;5M'), [{ k: 'click', row: 4 }]);
  assert.deepEqual(parseInput('\x1b[<0;10;5m'), []); // soltar el botón no hace nada
  assert.deepEqual(parseInput('\x1b[<64;1;1M\x1b[<65;1;1M'), [{ k: 'wheel', dir: -1 }, { k: 'wheel', dir: 1 }]);
  assert.deepEqual(parseInput('\x03'), [{ k: 'quit' }]);
});

test('debounce: una ráfaga → una llamada', async () => {
  let n = 0;
  const f = debounce(() => n++, 50);
  for (let i = 0; i < 100; i++) f();
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(n, 1);
});

test('findRepo fuera de un repo da error claro', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gl-'));
  await assert.rejects(findRepo(dir), /no es un repositorio git/);
});

test('findRepo y watchRepo en un repo real: un commit dispara un aviso', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gl-'));
  await run('git', ['init', '-q'], dir);
  const repo = await findRepo(dir);
  assert.equal(path.resolve(repo.top).toLowerCase(), path.resolve(fs.realpathSync.native(dir)).toLowerCase());
  let n = 0;
  const stop = watchRepo(repo.gitDir, () => n++, 100);
  await run('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x'], dir);
  await new Promise((r) => setTimeout(r, 600));
  stop();
  assert.ok(n >= 1, `avisos: ${n}`);
  assert.ok(n <= 2, `una ráfaga debería dar 1 aviso (dio ${n})`);
});

test('parseInput: la respuesta OSC 11 (fondo) es un evento bg, no teclas', () => {
  assert.deepEqual(parseInput('\x1b]11;rgb:ffff/ffff/ffff\x07'), [{ k: 'bg', light: true }]);
  assert.deepEqual(parseInput('\x1b]11;rgb:0d0d/0a0a/1414\x1b\\j'), [{ k: 'bg', light: false }, { k: 'char', ch: 'j' }]);
  assert.deepEqual(parseInput('\x1b]10;rgb:ffff/ffff/ffff\x07'), []); // otra OSC: se ignora
  assert.deepEqual(parseInput('\x1b]11;rgb:ff'), []); // a medias: se descarta entera
});

test('isLightBackground: claro, oscuro y respuestas raras', () => {
  assert.equal(isLightBackground('rgb:ffff/ffff/ffff'), true);
  assert.equal(isLightBackground('rgb:fafa/fafa/fafa'), true);
  assert.equal(isLightBackground('rgb:0c0c/0c0c/0c0c'), false);
  assert.equal(isLightBackground('rgb:ff/ff/ff'), true); // 2 dígitos por canal
  assert.equal(isLightBackground('nada'), null);
});
