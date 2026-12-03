import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relTime, parseMeta, parseDetail, parseDirty, META_ARGS, detailArgs } from '../src/meta.ts';

test('relTime', () => {
  const now = 1_000_000;
  assert.equal(relTime(now - 30, now), 'ahora');
  assert.equal(relTime(now - 12 * 60, now), '12 min');
  assert.equal(relTime(now - 3 * 3600, now), '3 h');
  assert.equal(relTime(now - 30 * 3600, now), 'ayer');
  assert.equal(relTime(now - 4 * 86400, now), '4 d');
  assert.equal(relTime(now - 15 * 86400, now), '2 sem');
  assert.equal(relTime(now - 70 * 86400, now), '2 mes');
  assert.equal(relTime(now - 800 * 86400, now), '2 a');
});

test('parseMeta', () => {
  const m = parseMeta('aaa\x1fRafa\x1f1700000000\nbbb\x1fIrene\x1f1700000100\n');
  assert.deepEqual(m.get('bbb'), { author: 'Irene', at: 1700000100 });
  assert.equal(m.size, 2);
});

test('parseDetail con cuerpo, archivos y binario', () => {
  const d = parseDetail('fedcea7\x1fRafa\x1fjue 03 dic 10:00\x1ffeat: x\x1fLínea 1\nLínea 2\n',
    '184\t0\tapps/a.cs\n-\t-\tlogo.png\n', 'A\tapps/a.cs\nM\tlogo.png\n');
  assert.equal(d.hash, 'fedcea7');
  assert.equal(d.subject, 'feat: x');
  assert.deepEqual(d.body, ['Línea 1', 'Línea 2']);
  assert.deepEqual(d.files[0], { kind: 'A', path: 'apps/a.cs', add: 184, del: 0 });
  assert.equal(d.files[1].add, 0);
  assert.equal(d.files[1].kind, 'M');
});

test('parseDetail: la fecha (unix) sale en español', () => {
  const d = parseDetail('abcRafa1764755400msg', '', '');
  assert.match(d.date, /^(lun|mar|mié|jue|vie|sáb|dom) \d{1,2} [a-z]+ \d{2}:\d{2}$/);
});

test('parseDetail sin cuerpo ni archivos (merge vacío)', () => {
  const d = parseDetail('abc\x1fRafa\x1ffecha\x1fmerge\x1f\n', '', '');
  assert.deepEqual(d.body, []);
  assert.deepEqual(d.files, []);
});

test('parseDirty', () => {
  assert.equal(parseDirty(' M a\n?? b\n'), 2);
  assert.equal(parseDirty(''), 0);
});

test('comandos de solo lectura', () => {
  assert.deepEqual(META_ARGS, ['log', '--all', '--format=%H%x1f%an%x1f%at']);
  const d = detailArgs('abc');
  for (const args of [d.show, d.numstat, d.nameStatus]) assert.equal(args[0], 'show');
});
