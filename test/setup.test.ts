import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { assetName, exeName, gitGraphBin, modelsDir } from '../src/setup.ts';

test('assetName: x86-64 en los tres sistemas; Apple Silicon usa el de Intel; el resto no tiene', () => {
  assert.equal(assetName('win32', 'x64', 'v0.9.0'), 'git-graph-v0.9.0-windows-amd64.tar.gz');
  assert.equal(assetName('linux', 'x64', 'v0.9.0'), 'git-graph-v0.9.0-linux-amd64.tar.gz');
  assert.equal(assetName('darwin', 'arm64', 'v0.9.0'), 'git-graph-v0.9.0-macos-amd64.tar.gz');
  assert.equal(assetName('linux', 'arm64'), null);
  assert.equal(assetName('freebsd', 'x64'), null);
});

test('gitGraphBin: el incluido si existe, si no el del PATH', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mini-git-vendor-'));
  try {
    assert.equal(gitGraphBin(dir, 'linux'), 'git-graph');
    fs.writeFileSync(path.join(dir, exeName('win32')), '');
    assert.equal(gitGraphBin(dir, 'win32'), path.join(dir, 'git-graph.exe'));
    assert.equal(gitGraphBin(dir, 'linux'), 'git-graph');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('modelsDir: la carpeta de modelos de git-graph en cada sistema', () => {
  assert.equal(modelsDir('win32', { APPDATA: 'C:\A' }, 'C:\H'), path.join('C:\A', 'git-graph', 'models'));
  assert.equal(modelsDir('darwin', {}, '/Users/x'), path.join('/Users/x', 'Library', 'Application Support', 'git-graph', 'models'));
  assert.equal(modelsDir('linux', {}, '/home/x'), path.join('/home/x', '.config', 'git-graph', 'models'));
  assert.equal(modelsDir('linux', { XDG_CONFIG_HOME: '/cfg' }, '/home/x'), path.join('/cfg', 'git-graph', 'models'));
});
