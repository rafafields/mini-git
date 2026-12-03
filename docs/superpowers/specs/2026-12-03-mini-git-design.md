# mini-git — visor de grafo git en terminal (diseño)

Fecha: 2026-12-03 · Diseño visual aprobado en el lienzo
"Visor de grafo git EVA-01 · diseño" (https://claude.ai/artifact/DuinB4S3z6ufD6UqiM7KDQ).

## Por qué

El equipo de Rafa trabaja con gitflow (master, develop, `feature/*`, `patch/*`, `docs/*`)
y varios desarrolladores con features abiertas a la vez. En los visores que asignan
carriles según cabe, las ramas se mezclan y no se puede seguir una feature de principio
a fin. `git-igitt` tiene los carriles correctos (los de `git-graph`) pero le sobran
paneles y no le gusta su selección. Rafa prefiere herramientas de terminal a mods de
Herdr; esta es una herramienta propia y sencilla que se abre en una pestaña de Herdr.

## Objetivos

- Ver el historial como grafo con **un carril fijo por rama** y **un color por rama**,
  con el mensaje de cada commit a la derecha del grafo.
- **En vivo**: se actualiza sola cuando cambia el repo, sin perder la selección.
- **Una línea por commit.** El detalle solo al pulsar ⏎, en un **panel inferior**.
- Estética del tema EVA-01 y del estilo de Clack (guía `│` a la izquierda, `◆`).

## No objetivos

- No escribe en el repo: nada de checkout, commit, stage, push ni fetch.
- No calcula carriles por su cuenta: eso lo hace `git-graph` con el modelo `eva01`.
- No es un mod de Herdr ni depende de Herdr.

## Anti-objetivos (sería un fracaso aunque funcione)

- Carriles que cambian de columna entre refrescos o mezclan ramas.
- Pantalla cargada: paneles fijos de archivos o detalle, cajas alrededor de todo.
- Colores semánticos (por tipo de rama o estado): el color identifica ramas, nada más.
- Parpadeo o salto de scroll al refrescar.

## Enfoques considerados

1. **Mod nativo de Herdr** — integración total, pero código más grande y Rafa prefiere
   herramientas de terminal. Descartado.
2. **Herramienta hecha** (`git-igitt`, `keifu`) — probadas o revisadas: a una le sobran
   paneles, a la otra además le faltan los carriles por rama. Descartado.
3. **Herramienta propia encima de `git-graph`** (elegido): `git-graph` resuelve lo difícil
   (carriles estables por rama, nombres de ramas borradas sacados de los merges) y la
   herramienta solo presenta. Poco código que mantener.

## Lo que decidió Rafa

- **Glifos clásicos** de `git-graph` estilo fino: `│ ─ ├ ┤ ┐ ┘ ┼`, `●` commit, `○` merge.
  (Se probaron bloques, sombras, pulso y jerarquía; se quedó con el clásico.)
- **Un color por rama**, no por tipo. master y develop siempre los mismos; el resto
  rota por la paleta. La interfaz (texto, selección, ayudas) es neutra.
- **Fila**: guía · grafo · hash corto · mensaje · ramas · autor · hace. El **mensaje cede
  con `…`** para que el **autor siempre se vea**. A 80 columnas se oculta "hace" y las
  ramas se abrevian (`f/`, `p/`) y se muestra solo la primera.
- **Selección**: `◆` en la guía + mensaje en negrita (estilo Clack). Clic selecciona,
  segundo clic abre el detalle.
- **Detalle**: panel inferior (no en la misma línea) con hash completo, autor, fecha,
  ramas, mensaje, cuerpo y archivos con `+`/`−`. El historial encoge; no se mueve.
  El panel sigue a la selección.
- **Barra inferior**: leyenda de ramas visibles con su color, `±N` cambios sin
  commitear, `● en vivo · hace N s`. Debajo, la tira de atajos.
- **Sin título dentro**: el nombre lo pone la pestaña de Herdr.
- **Carril de master**: vacío hasta su último commit (columna reservada).

## Cómo funciona (decisiones de construcción, a cargo de Claude)

- **Nombre**: `mini-git` (antes `git-lanes`). Alias `git-mini` en el `bin`, para que funcione como subcomando: `git mini`.
- **Lenguaje**: TypeScript ejecutado directamente con Node 22.18+ (type stripping),
  sin paso de compilación. Sin dependencias de runtime salvo, si hace falta, una para
  el ancho de caracteres. Tests con `node:test`.
- **Datos**:
  - Grafo: `git-graph --model eva01 --style thin --wrap none --color always
    --format "<RS>%H<US>%d<US>%s"`. Cada línea: lo anterior a `<RS>` es el grafo (con
    sus colores ANSI); si no hay `<RS>`, es una fila de unión sin commit.
  - Autor y fecha: `git log --all --format=%H<US>%an<US>%at` (`git-graph` no tiene `%at`).
  - Detalle: `git show -s --format=...` y `git show --numstat --format= <hash>`.
  - Cambios sin commitear: `git status --porcelain`.
- **Colores**: el grafo conserva los colores ANSI que pone `git-graph`; con el tema
  eva01 de Herdr/Alacritty salen de esa paleta. El modelo `eva01` pasa a dar a
  master y develop un color fijo y a todas las demás ramas un color de una lista que
  rota (un color por rama). Ramas y leyenda usan el color del carril de su rama.
- **En vivo**: vigila `.git` (`HEAD`, `refs/`, `packed-refs`, `logs/HEAD`, índice) con
  `fs.watch` y antirrebote ~300 ms; vuelve a ejecutar y redibuja manteniendo la
  selección por hash y el scroll. Además un refresco de seguridad cada pocos segundos.
- **Pantalla**: pantalla alternativa, modo raw, redibujado completo por fotograma
  (sin parpadeo: se escribe el frame entero de una vez). Ratón SGR para clic y rueda.
  Se adapta al redimensionar.
- **Teclas**: `↑↓`/`j k`/rueda mover · `⏎` abrir/cerrar detalle · `esc` cerrar ·
  `g`/`G` inicio/fin · `@` ir a HEAD · `/` buscar (mensaje, autor, hash) · `q` salir.
  (`b` ir a rama queda para después.)
- **Límite**: carga los últimos N commits (por defecto 500, `-n` para cambiarlo).

## Lo que queda al constructor

- Estructura de módulos, nombres internos y forma de los tests.
- Cómo leer el ancho de pantalla en Windows y degradar si no hay ratón.
- Mensajes de error (no es un repo, falta `git-graph`).

## Hecho cuando

- `mini-git` en `C:\Code\OdySIF` muestra el grafo con los carriles y colores de
  `git-graph`, el mensaje y el autor siempre visibles, y la barra inferior.
- Un commit nuevo en el repo aparece solo en ≤1 s sin perder la selección.
- ⏎ abre y cierra el panel inferior con los datos del commit seleccionado.
- Funciona en una pestaña de Herdr de 80 columnas y en una ancha.
