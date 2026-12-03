import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs, HELP } from '../src/args.ts';

test('parseArgs: valores por defecto, sin modelo', () => {
  assert.deepEqual(parseArgs([], 'C:/r'), { n: 500, cwd: 'C:/r', model: undefined });
});

test('parseArgs: -m y --model eligen el modelo de git-graph', () => {
  assert.equal((parseArgs(['-m', 'eva01'], '.') as { model?: string }).model, 'eva01');
  assert.equal((parseArgs(['--model', 'x', '-n', '20'], '.') as { model?: string }).model, 'x');
});

test('parseArgs: errores y ayuda', () => {
  assert.equal(parseArgs(['-h'], '.'), HELP);
  assert.match(parseArgs(['-m'], '.') as string, /-m necesita/);
  assert.match(parseArgs(['--raro'], '.') as string, /opción desconocida/);
});
