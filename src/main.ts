#!/usr/bin/env node
// mini-git: visor del grafo git en terminal, en vivo y de solo lectura.

import { run, findRepo, checkTools, describeGraphError, GIT_GRAPH, type Repo } from './git.ts';
import { graphArgs, parseGraphOutput } from './graph.ts';
import { META_ARGS, STATUS_ARGS, parseMeta, parseDetail, parseDirty, detailArgs, type Detail, type Meta } from './meta.ts';
import { initState, reduce, withRows, type State } from './state.ts';
import { renderScreen, listHeight, type View } from './screen.ts';
import { parseInput } from './input.ts';
import { watchRepo } from './watch.ts';
import { parseArgs, HELP } from './args.ts';
import { BG_QUERY } from './background.ts';
import { setLightBackground } from './row.ts';

const ENTER = '\x1b[?1049h\x1b[?25l\x1b[?1000h\x1b[?1006h';
const LEAVE = '\x1b[?1000l\x1b[?1006l\x1b[0m\x1b[?25h\x1b[?1049l';
async function main(argv: string[]): Promise<void> {
  const args = parseArgs(argv, process.cwd());
  if (typeof args === 'string') { process.stdout.write(args); process.exit(args === HELP ? 0 : 2); }
  const tools = await checkTools(args.cwd);
  if (tools) fail(tools);
  let repo: Repo;
  try { repo = await findRepo(args.cwd); } catch (e) { fail((e as Error).message); }
  if (!process.stdin.isTTY || !process.stdout.isTTY) fail('mini-git necesita una terminal interactiva.');
  // Una pasada antes de abrir la interfaz: un fallo sin arreglo (falta el modelo) sale con un mensaje claro.
  let notice: string | undefined;
  try { await run(GIT_GRAPH, graphArgs(1, args.model), repo.top); } catch (e) {
    const err = describeGraphError((e as Error).message);
    if (err.fatal) fail(err.msg);
    notice = err.msg;
  }

  const out = process.stdout;
  let state: State = initState([]);
  let meta = new Map<string, Meta>();
  let dirty = 0;
  let lastRefresh = Date.now() / 1000;
  let loaded = false;
  const details = new Map<string, Detail>();
  const pendingDetail = new Set<string>();

  const view = (): View => {
    const hash = state.rows[state.sel]?.commit?.hash;
    return {
      cols: out.columns || 80,
      rows: out.rows || 24,
      meta,
      now: Date.now() / 1000,
      detail: hash ? details.get(hash) ?? null : null,
      dirty,
      lastRefresh,
      loading: !loaded,
      notice,
    };
  };
  const draw = () => { out.write('\x1b[H' + renderScreen(state, view()).join('\r\n')); };

  const ensureDetail = () => {
    const hash = state.rows[state.sel]?.commit?.hash;
    if (!state.open || !hash || details.has(hash) || pendingDetail.has(hash)) return;
    pendingDetail.add(hash);
    const a = detailArgs(hash);
    Promise.all([run('git', a.show, repo.top), run('git', a.numstat, repo.top), run('git', a.nameStatus, repo.top)])
      .then(([show, num, names]) => { details.set(hash, parseDetail(show, num, names)); draw(); })
      .catch(() => {})
      .finally(() => pendingDetail.delete(hash));
  };

  let refreshing = false;
  let again = false;
  const refresh = async () => {
    if (refreshing) { again = true; return; }
    refreshing = true;
    try {
      let graphErr: string | null = null;
      const [graph, log, status] = await Promise.all([
        run(GIT_GRAPH, graphArgs(args.n, args.model), repo.top).catch((e: Error) => { graphErr = e.message; return ''; }),
        run('git', META_ARGS, repo.top).catch(() => ''),
        run('git', STATUS_ARGS, repo.top).catch(() => ''),
      ]);
      dirty = parseDirty(status);
      if (graphErr !== null) {
        // Fallo puntual (p. ej. a mitad de un rebase): se conservan las filas y la selección; el aviso va a la barra.
        notice = describeGraphError(graphErr).msg;
        if (log) meta = parseMeta(log);
        loaded = true;
        draw();
        return;
      }
      notice = undefined;
      const rows = parseGraphOutput(graph);
      meta = parseMeta(log);
      state = loaded ? withRows(state, rows) : initState(rows);
      state = { ...state, authors: new Map([...meta].map(([h, m]) => [h, m.author])) };
      state = reduce(state, { k: 'char', ch: '' }, listHeight(state, view())); // reajusta el scroll
      loaded = true;
      lastRefresh = Date.now() / 1000;
      ensureDetail();
      draw();
    } finally {
      refreshing = false;
      if (again) { again = false; void refresh(); }
    }
  };

  let closed = false;
  // En un worktree enlazado las ramas viven en el .git común: se vigilan los dos.
  const stops = [watchRepo(repo.gitDir, () => void refresh())];
  if (repo.commonDir.toLowerCase() !== repo.gitDir.toLowerCase()) stops.push(watchRepo(repo.commonDir, () => void refresh()));
  const stopWatch = () => stops.forEach((f) => f());
  // Solo se recalcula cuando cambia .git; el redibujo por minuto es para la columna "hace".
  const timers = [setInterval(draw, 60_000)];
  const cleanup = () => {
    if (closed) return;
    closed = true;
    timers.forEach(clearInterval);
    stopWatch();
    try { process.stdin.setRawMode(false); } catch { /* ya cerrada */ }
    out.write(LEAVE);
  };
  process.on('exit', cleanup);
  process.on('uncaughtException', (e) => { cleanup(); process.stderr.write(`mini-git: ${e.stack ?? e}\n`); process.exit(1); });

  // ENTER y la pregunta por el fondo (OSC 11): la respuesta llega por stdin como un evento 'bg'.
  out.write(ENTER + BG_QUERY);
  process.stdin.setRawMode(true);
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk: string) => {
    for (const ev of parseInput(chunk)) {
      if (ev.k === 'bg') { setLightBackground(ev.light); continue; }
      const v = view();
      const h = listHeight(state, v);
      if (ev.k === 'click') {
        if (ev.row >= h) continue; // clic fuera del historial
        state = reduce(state, { k: 'click', row: state.scroll + ev.row }, h);
      } else {
        state = reduce(state, ev, h);
      }
      if (state.quit) { cleanup(); process.exit(0); }
    }
    state = reduce(state, { k: 'char', ch: '' }, listHeight(state, view()));
    ensureDetail();
    draw();
  });
  out.on('resize', () => { out.write('\x1b[2J'); draw(); });

  draw();
  await refresh();
}

function fail(msg: string): never {
  process.stderr.write(`mini-git: ${msg}\n`);
  process.exit(1);
}

void main(process.argv.slice(2));
