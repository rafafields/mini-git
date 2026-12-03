// Vigilancia de .git: avisa una vez por ráfaga de cambios.

import fs from 'node:fs';

export function debounce(fn: () => void, ms: number): () => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  return () => {
    if (t) clearTimeout(t);
    t = setTimeout(() => { t = undefined; fn(); }, ms);
  };
}

const IGNORE = /(^|[\\/])(objects|lfs|hooks|info)([\\/]|$)|\.lock$|(^|[\\/])(FETCH_HEAD|gc\.log)$/;

/** Vigila el directorio .git (recursivo). Devuelve la función para dejar de vigilar. */
export function watchRepo(gitDir: string, onChange: () => void, ms = 300): () => void {
  const fire = debounce(onChange, ms);
  let w: fs.FSWatcher | undefined;
  try {
    w = fs.watch(gitDir, { recursive: true }, (_ev, file) => {
      if (file && IGNORE.test(String(file))) return;
      fire();
    });
    w.on('error', () => {});
  } catch {
    // Sin vigilancia: queda el refresco periódico del programa.
  }
  return () => w?.close();
}
