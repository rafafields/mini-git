# mini-git

Grafo de git en la terminal, **en vivo** y de **solo lectura**: un carril por rama, el mensaje de cada commit a su derecha y el detalle solo cuando lo pides.

```
     ▶      4d9ddf8  feat(login): recordar la sesión          feature/login  ◂ HEAD  Ana     25 min
     ●      b3bd7af  feat(login): formulario de acceso                               Ana     50 min
   ┌─┘
   ○◂┐      3808f79  merge: feature/export en develop                       develop  Luis     19 h
   │ ●      c79010e  feat(export): exportar a CSV               feature/export  Luis     19 h
   ● login   ● develop   ● export                                   ±2   ● en vivo · 11:46:06
   ↑↓ mover   ⏎ detalle   / buscar   @ HEAD   q salir
```

- La vista se actualiza sola cuando cambia algo en `.git` (commit, checkout, merge, fetch, `git add`…). Si no cambia nada, no ejecuta git.
- Los colores son los de tu terminal: sigue su tema, claro u oscuro (al arrancar pregunta a la terminal de qué color es su fondo; si no contesta, supone uno oscuro).
- El commit seleccionado cambia su punto por `▶`: en blanco si está en `main`/`master`, en verde en cualquier otra rama. Su hash va en verde.
- Nunca escribe en el repositorio.

## Requisitos

- **Node.js 22.18 o superior.** Ejecuta el TypeScript directamente, sin compilar y sin dependencias.
- **git**
- **[git-graph](https://github.com/git-bahn/git-graph)**, que es el que calcula los carriles. **Se instala solo** con mini-git (ver abajo).

## Instalación

Un solo comando, en cualquier máquina con Node y git:

```
npm install -g https://github.com/rafafields/mini-git/archive/refs/heads/main.tar.gz
```

Crea el comando `mini-git` y el alias `git-mini`, que git también acepta como subcomando: `git mini`. Para actualizar, repite el mismo comando. (La forma corta `github:rafafields/mini-git` no sirve: npm 11 deja el paquete global como un enlace a una carpeta temporal que luego borra.)

Al instalar, mini-git:

- descarga git-graph (v0.9.0, la última que publica ejecutables) dentro de su propia carpeta, en `vendor/`. No toca tu `PATH`;
- copia el modelo [`carriles`](#un-color-por-rama-opcional-recomendado-con-gitflow) a la carpeta de modelos de git-graph, si no lo tienes ya.

Si la descarga falla, la instalación sigue y mini-git usa el `git-graph` que tengas en el `PATH`. Solo hay ejecutables para x86-64: en un Mac con Apple Silicon funciona con Rosetta; en Linux ARM tendrás que instalar git-graph a mano (`cargo install git-graph`).

### Para desarrollarlo

```
git clone https://github.com/rafafields/mini-git.git
cd mini-git
npm link
npm run setup
```

`npm link` enlaza los comandos a esta carpeta, así que basta con `git pull` para actualizar. `npm run setup` descarga git-graph y copia el modelo (lo mismo que hace la instalación global).

## Uso

Desde cualquier carpeta de un repositorio:

```
mini-git
```

| Opción | Qué hace |
|---|---|
| `-n <N>` | Cuántos commits cargar (500 por defecto). |
| `-C <carpeta>` | Muestra otro repositorio sin cambiar de carpeta. |
| `-m <modelo>` | Modelo de ramas de git-graph (ver abajo). Sin él, el que git-graph use por defecto. |
| `-h` | Ayuda. |

### Atajos

| Tecla | Acción |
|---|---|
| `↑` `↓` / `j` `k` / rueda | Mover la selección (salta las líneas de unión) |
| `RePág` `AvPág` | Una pantalla arriba / abajo |
| `Inicio` `Fin` / `g` `G` | Primer / último commit |
| `@` | Ir a HEAD |
| `⏎` / clic en la fila seleccionada | Abrir o cerrar el detalle (archivos y cuerpo del mensaje) |
| `Esc` | Cerrar el detalle |
| `/` | Buscar por hash, mensaje o autor; `⏎` salta al siguiente, `n` también fuera de la búsqueda |
| `q` / `Ctrl+C` | Salir |

### La barra inferior

- **Leyenda**: las ramas visibles con su color.
- **`±N`**: archivos modificados sin commitear. Se recalcula con cada cambio de git, no al guardar un archivo.
- **`● en vivo · hh:mm:ss`**: hora del último cambio detectado.
- **`▲ …`**: avisos, por ejemplo cuando el repositorio aún no tiene commits o git-graph falla un momento (la lista anterior se conserva).

## Un color por rama (opcional, recomendado con gitflow)

El modelo por defecto de git-graph colorea por *tipo* de rama, así que todas las `feature/*` comparten color. Con varias personas trabajando a la vez se lee mejor si cada rama tiene el suyo. Para eso, el repo incluye [`models/carriles.toml`](models/carriles.toml):

- `master` / `main` a la izquierda, después `release` / `hotfix`, después `develop`;
- `master` en rojo y `develop` en magenta; el resto de ramas van rotando entre ocho colores;
- los carriles de `feature/*`, `release/*`… se conservan aunque la rama se haya borrado tras el merge.

La instalación lo copia a la carpeta de modelos de git-graph. Si lo cambias, cópialo de nuevo a mano:

```
# Windows (PowerShell)
copy models\carriles.toml $env:APPDATA\git-graph\models\

# macOS
cp models/carriles.toml ~/Library/Application\ Support/git-graph/models/

# Linux
cp models/carriles.toml ~/.config/git-graph/models/
```

```
mini-git -m carriles
```

Para no escribirlo cada vez, crea un alias (por ejemplo, en PowerShell, `function gl { mini-git -m carriles @args }` en tu `$PROFILE`).

Los colores son nombres ANSI (`bright_red`, `cyan`…): los pinta tu terminal con su tema.

## Cómo funciona

| Archivo | Qué hace |
|---|---|
| `bin/mini-git.mjs`, `bin/ts.mjs` | Lanzador: quita los tipos de los `.ts` al cargarlos (Node no lo hace dentro de `node_modules`, donde queda tras instalarlo) |
| `src/main.ts` | Arranque, pantalla alternativa, teclado, refrescos |
| `src/args.ts` | Opciones de la línea de órdenes |
| `src/git.ts` | Ejecuta git y git-graph; localiza el repo (también worktrees) |
| `src/setup.ts` | Instalación: descarga git-graph a `vendor/` y copia el modelo `carriles` |
| `src/graph.ts` | Lee la salida de git-graph: grafo con colores, hash, ramas, mensaje |
| `src/meta.ts` | Autor y fecha (`git log`), detalle (`git show`), `±N` (`git status`) |
| `src/state.ts` | Estado y respuesta a cada tecla (puro, sin E/S) |
| `src/row.ts`, `src/screen.ts` | Dibujo de cada fila y de la pantalla completa; paleta para fondo claro u oscuro |
| `src/background.ts` | Pregunta el color de fondo a la terminal (OSC 11) y decide si es claro |
| `src/width.ts`, `src/ansi.ts` | Ancho real del texto (acentos, emoji, CJK) y códigos de color |
| `src/watch.ts` | Vigila `.git` y agrupa las ráfagas de cambios (300 ms) |

`git status` se ejecuta con `--no-optional-locks`, así que no bloquea un `git commit` que lances a la vez en otra terminal.

## Tests

```
npm test
```

## Limitaciones conocidas

- `-C` con una carpeta que no existe dice que no encuentra git.
- Las rutas con acentos salen escapadas en el detalle (`"\303\251xito.txt"`).
- Con HEAD separado (rebase, bisect) no aparece la marca `◂ HEAD`.
- Los remotos que no se llaman `origin` se muestran como ramas locales.
- Al cambiar el tamaño de la ventana, la selección puede quedar fuera de la vista hasta pulsar una tecla.
- Cada actualización lee todo `git log --all`: en repos de cientos de miles de commits se notará.
