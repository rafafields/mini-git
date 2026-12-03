import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGraphOutput, graphArgs, GRAPH_FORMAT } from '../src/graph.ts';

test('fila de commit: grafo coloreado, hash, refs y asunto', () => {
  const line = ' \x1b[38;5;14m●\x1b[0m  \x1e\x1b[38;5;11mfedcea7c8ee1\x1b[0m\x1f (\x1b[38;5;14mHEAD ->\x1b[0m \x1b[38;5;14mfeature/6725-clients\x1b[0m, \x1b[38;5;13morigin/develop\x1b[0m)\x1f feat(contacts): tabla';
  const [row] = parseGraphOutput(line);
  assert.deepEqual(row.graph.map(c => c.ch).join('').trimEnd(), ' ●');
  assert.equal(row.graph[1].sgr, '38;5;14');
  assert.equal(row.commit!.hash, 'fedcea7c8ee1');
  assert.equal(row.commit!.subject, 'feat(contacts): tabla');
  assert.deepEqual(row.commit!.refs.map(r => [r.name, r.head, r.remote]),
    [['feature/6725-clients', true, false], ['origin/develop', false, true]]);
  assert.equal(row.commit!.refs[0].sgr, '38;5;14');
});

test('fila de unión sin commit', () => {
  const [row] = parseGraphOutput(' \x1b[38;5;11m┣\x1b[0m\x1b[38;5;14m━┛\x1b[0m  ');
  assert.equal(row.commit, null);
  assert.equal(row.graph.map(c => c.ch).join('').trimEnd(), ' ┣━┛');
});

test('tags: "tag: v1.4.0" se marca como tag', () => {
  const [row] = parseGraphOutput(' ○  \x1eabc\x1f (tag: v1.4.0, master)\x1f release');
  assert.deepEqual(row.commit!.refs.map(r => [r.name, r.tag]), [['v1.4.0', true], ['master', false]]);
});

test('salida vacía → sin filas; línea final vacía ignorada', () => {
  assert.deepEqual(parseGraphOutput(''), []);
  assert.equal(parseGraphOutput(' ●  \x1ea\x1f\x1f x\n').length, 1);
});

test('graphArgs: sin modelo usa el de git-graph por defecto', () => {
  assert.deepEqual(graphArgs(500), ['--style', 'thin', '--wrap', 'none', '--color', 'always', '-n', '500', '--format', GRAPH_FORMAT]);
});

test('graphArgs: con modelo lo pasa a git-graph', () => {
  assert.deepEqual(graphArgs(500, 'eva01').slice(0, 2), ['--model', 'eva01']);
  assert.equal(GRAPH_FORMAT, '\x1e%H\x1f%d\x1f%s');
});
