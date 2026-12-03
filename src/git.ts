// Procesos externos: git y git-graph. Solo lectura.

import { execFile } from 'node:child_process';

export function run(cmd: string, args: string[], cwd: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { cwd, maxBuffer: 64 * 1024 * 1024, windowsHide: true, encoding: 'utf8' }, (err, stdout, stderr) => {
      if (err) reject(Object.assign(new Error(String(stderr || err.message).trim()), { code: (err as NodeJS.ErrnoException).code }));
      else resolve(stdout);
    });
  });
}

export type Repo = { top: string; gitDir: string; commonDir: string };

/** gitDir: el .git de este árbol; commonDir: el .git compartido (refs, objetos) — distinto en un worktree enlazado. */
export async function findRepo(cwd: string): Promise<Repo> {
  try {
    const out = await run('git', ['rev-parse', '--show-toplevel', '--absolute-git-dir', '--path-format=absolute', '--git-common-dir'], cwd);
    const [top, gitDir, commonDir] = out.trim().split(/\r?\n/);
    return { top, gitDir, commonDir: commonDir || gitDir };
  } catch {
    throw new Error(`${cwd} no es un repositorio git`);
  }
}

/** null si todo está; si no, el aviso para la persona. */
export async function checkTools(cwd: string): Promise<string | null> {
  try { await run('git', ['--version'], cwd); } catch { return 'No encuentro git en el PATH.'; }
  try { await run('git-graph', ['--version'], cwd); } catch {
    return 'No encuentro git-graph en el PATH. Instálalo desde https://github.com/git-bahn/git-graph/releases';
  }
  return null;
}

/** Traduce el stderr de git-graph. fatal: no se arregla esperando (salir antes de abrir la interfaz). */
export function describeGraphError(stderr: string): { fatal: boolean; msg: string } {
  const m = /No branching model named '([^']+)'/.exec(stderr);
  if (m) return { fatal: true, msg: `git-graph no encuentra el modelo ${m[1]} (falta %APPDATA%\\git-graph\\models\\${m[1]}.toml).` };
  if (/reference '[^']*' not found/.test(stderr)) return { fatal: false, msg: 'El repositorio aún no tiene commits.' };
  const first = stderr.split(/\r?\n/).find((l) => l.trim()) ?? 'error desconocido';
  return { fatal: false, msg: `git-graph falló: ${first.replace(/^ERROR:\s*/, '').trim()}` };
}
