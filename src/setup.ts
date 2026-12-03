// Instalación de lo que mini-git necesita y no es npm: el ejecutable de git-graph
// (en vendor/, dentro del paquete) y el modelo de ramas carriles.

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** git-graph 0.9.1 se publicó sin ejecutables: 0.9.0 es la última que los tiene. */
export const GIT_GRAPH_VERSION = 'v0.9.0';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const VENDOR_DIR = path.join(ROOT, 'vendor');
const MODELS_SRC = path.join(ROOT, 'models');

export function exeName(platform: string = process.platform): string {
  return platform === 'win32' ? 'git-graph.exe' : 'git-graph';
}

/** El git-graph incluido si está instalado; si no, el del PATH. */
export function gitGraphBin(dir: string = VENDOR_DIR, platform: string = process.platform): string {
  const p = path.join(dir, exeName(platform));
  return fs.existsSync(p) ? p : 'git-graph';
}

/** Solo hay ejecutables x86-64. En un Mac con Apple Silicon el de Intel corre con Rosetta. */
export function assetName(platform: string, arch: string, version: string = GIT_GRAPH_VERSION): string | null {
  const sys = ({ win32: 'windows', linux: 'linux', darwin: 'macos' } as Record<string, string>)[platform];
  if (!sys) return null;
  if (arch !== 'x64' && !(platform === 'darwin' && arch === 'arm64')) return null;
  return `git-graph-${version}-${sys}-amd64.tar.gz`;
}

/** Carpeta de modelos de git-graph en cada sistema. */
export function modelsDir(platform: string, env: NodeJS.ProcessEnv, home: string): string {
  if (platform === 'win32') return path.join(env.APPDATA ?? path.join(home, 'AppData', 'Roaming'), 'git-graph', 'models');
  if (platform === 'darwin') return path.join(home, 'Library', 'Application Support', 'git-graph', 'models');
  return path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), 'git-graph', 'models');
}

function tar(args: string[], cwd: string): Promise<void> {
  // En Windows, el tar de System32: el de Git Bash confunde "C:" con un host remoto.
  const win = process.platform === 'win32' && path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
  const cmd = win && fs.existsSync(win) ? win : 'tar';
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, windowsHide: true }, (err, _out, stderr) => (err ? reject(new Error(stderr || err.message)) : resolve()));
  });
}

async function installGitGraph(): Promise<string> {
  const target = path.join(VENDOR_DIR, exeName());
  if (fs.existsSync(target)) return `git-graph ya está en ${target}`;
  const asset = assetName(process.platform, process.arch);
  if (!asset) return `no hay git-graph para ${process.platform}-${process.arch}: instálalo a mano y déjalo en el PATH`;
  const url = `https://github.com/git-bahn/git-graph/releases/download/${GIT_GRAPH_VERSION}/${asset}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`descarga fallida (${res.status}) de ${url}`);
  fs.mkdirSync(VENDOR_DIR, { recursive: true });
  const file = path.join(VENDOR_DIR, asset);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  try { await tar(['-xzf', asset], VENDOR_DIR); } finally { fs.rmSync(file, { force: true }); }
  if (!fs.existsSync(target)) throw new Error(`el archivo ${asset} no traía ${exeName()}`);
  if (process.platform !== 'win32') fs.chmodSync(target, 0o755);
  return `git-graph ${GIT_GRAPH_VERSION} instalado en ${target}`;
}

/** Copia los modelos que falten; no pisa los que ya tengas (puedes haberlos cambiado). */
function installModels(): string {
  const dir = modelsDir(process.platform, process.env, os.homedir());
  fs.mkdirSync(dir, { recursive: true });
  const copied = fs.readdirSync(MODELS_SRC).filter((f) => f.endsWith('.toml') && !fs.existsSync(path.join(dir, f)));
  for (const f of copied) fs.copyFileSync(path.join(MODELS_SRC, f), path.join(dir, f));
  return copied.length ? `modelos copiados a ${dir}: ${copied.join(', ')}` : `modelos ya presentes en ${dir}`;
}

/** Nunca hace fallar la instalación: si algo sale mal, avisa y mini-git usará el git-graph del PATH. */
export async function setup(): Promise<void> {
  for (const [name, step] of [['git-graph', installGitGraph], ['modelos', installModels]] as const) {
    try { console.log(`mini-git: ${await step()}`); } catch (e) {
      console.warn(`mini-git: no he podido instalar ${name} (${(e as Error).message}).`);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await setup();
