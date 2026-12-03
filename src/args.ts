// Opciones de la línea de órdenes.

export type Args = { n: number; cwd: string; model: string | undefined };

export const HELP = `mini-git — grafo git en vivo (solo lectura)

Uso: mini-git [-n <commits>] [-C <carpeta>] [-m <modelo>]
  -n  cuántos commits cargar (500)
  -C  repositorio a mostrar (la carpeta actual)
  -m  modelo de ramas de git-graph (el que git-graph use por defecto)
`;

/** Las opciones, o el texto a mostrar (la ayuda o un error). */
export function parseArgs(argv: string[], cwd: string): Args | string {
  const args: Args = { n: 500, cwd, model: undefined };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') return HELP;
    if (a === '-n') {
      args.n = Number(argv[++i]);
      if (!Number.isInteger(args.n) || args.n < 1) return 'Error: -n necesita un número positivo.\n';
    } else if (a === '-C') {
      args.cwd = argv[++i] ?? cwd;
    } else if (a === '-m' || a === '--model') {
      args.model = argv[++i];
      if (!args.model) return 'Error: -m necesita el nombre de un modelo.\n';
    } else {
      return `Error: opción desconocida ${a}\n\n${HELP}`;
    }
  }
  return args;
}
