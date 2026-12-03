import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { parseGraphOutput } from '../src/graph.ts';
import { parseMeta, parseDetail, STATUS_ARGS } from '../src/meta.ts';
import { initState, withRows } from '../src/state.ts';
import { renderScreen, type View } from '../src/screen.ts';
import { stripAnsi } from '../src/ansi.ts';
import { sanitize } from '../src/width.ts';
import { describeGraphError, findRepo, run } from '../src/git.ts';

const view = (o: Partial<View> = {}): View => ({ cols: 100, rows: 12, meta: new Map(), now: 0, detail: null, dirty: 0, lastRefresh: 0, ...o });

test('fix1: errores de git-graph → mensaje claro; sin modelo es fatal', () => {
  assert.deepEqual(describeGraphError("ERROR: No branching model named 'eva01' found"),
    { fatal: true, msg: 'git-graph no encuentra el modelo eva01 (falta %APPDATA%\\git-graph\\models\\eva01.toml).' });
  assert.deepEqual(describeGraphError("reference 'refs/heads/master' not found"), { fatal: false, msg: 'El repositorio aún no tiene commits.' });
  assert.equal(describeGraphError('algo raro').fatal, false);
});

test('fix1: la barra muestra el aviso en vez de la leyenda', () => {
  const out = renderScreen(initState([]), view({ notice: 'git-graph falló: algo raro' })).map(stripAnsi);
  assert.match(out.at(-2)!, /git-graph falló: algo raro/);
});

test('fix9: antes de la primera carga dice "cargando…"', () => {
  const out = renderScreen(initState([]), view({ loading: true })).map(stripAnsi).join('\n');
  assert.match(out, /cargando…/);
  assert.doesNotMatch(out, /Aún no hay commits/);
});

test('fix2: arriba del todo, un commit nuevo queda visible', () => {
  const mk = (n: number, extra = '') => parseGraphOutput((extra ? [` ●  \x1e${extra}\x1f\x1f nuevo`] : []).concat(Array.from({ length: n }, (_, i) => ` ●  \x1eh${i}\x1f\x1f m${i}`)).join('\n'));
  const s = initState(mk(500));
  const t = withRows(s, mk(500, 'nuevo'));
  assert.equal(t.scroll, 0);
  assert.equal(t.rows[t.sel].commit!.hash, 'h0');
});

test('fix3: git status sin tomar el bloqueo del índice', () => {
  assert.deepEqual(STATUS_ARGS, ['--no-optional-locks', 'status', '--porcelain']);
});

test('fix4: sanitize expande tabuladores y quita controles', () => {
  assert.equal(sanitize('a\tb'), 'a    b');
  assert.equal(sanitize('x\x1b]52;c;ZXZpbA==\x07y\rz\x7f\x9b'), 'x]52;c;ZXZpbA==yz');
});

test('fix4: los datos de los commits llegan saneados', () => {
  const [row] = parseGraphOutput(' ●  \x1eabc\x1f (feat\x07ure/x)\x1f asunto\tcon\x1b]0;t\x07tab');
  assert.equal(row.commit!.subject, 'asunto    con]0;ttab');
  assert.equal(row.commit!.refs[0].name, 'feature/x');
  assert.equal(parseMeta('h\x1fRa\tfa\x1f1\n').get('h')!.author, 'Ra    fa');
  const d = parseDetail('h\x1fRafa\x1f1\x1fs\x1fConflicts:\n\tfile.cs\n', '1\t0\tpa\tth\x07.cs\n', 'M\tpa\tth\x07.cs\n');
  assert.deepEqual(d.body, ['Conflicts:', '    file.cs']);
});

test('fix-worktree: findRepo da también el .git común', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gl-'));
  const G = ['-c', 'user.name=t', '-c', 'user.email=t@t'];
  await run('git', ['init', '-q'], dir);
  await run('git', [...G, 'commit', '-q', '--allow-empty', '-m', 'x'], dir);
  const wt = path.join(dir, 'wt');
  await run('git', ['worktree', 'add', '-q', '-b', 'otra', wt], dir);
  const main = await findRepo(dir);
  const linked = await findRepo(wt);
  assert.equal(path.resolve(linked.commonDir).toLowerCase(), path.resolve(main.gitDir).toLowerCase());
  assert.notEqual(path.resolve(linked.gitDir).toLowerCase(), path.resolve(main.gitDir).toLowerCase());
});
