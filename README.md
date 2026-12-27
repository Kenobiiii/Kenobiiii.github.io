<a id="es"></a>
**ES** | [EN](#en)

# Kenobiiii.github.io

Mi portfolio: una web que muestra mis proyectos públicos de GitHub en un grafo, unidos a las tecnologías que usan. Se actualiza sola y permite comparar una oferta de trabajo con los proyectos. Está publicada en [kenobiiii.github.io](https://kenobiiii.github.io/).

## Tecnologías

- Web: JavaScript con módulos ES, HTML y CSS, sin framework
- Grafo: Canvas 2D
- Lectura de PDF: PDF.js, incluido en el repo
- Herramientas: Node.js, esbuild y los tests de Node (`node --test`)
- Publicación: GitHub Actions y GitHub Pages

![Página principal: barra lateral a la izquierda y grafo de proyectos a la derecha](docs/captura.jpg)

[Qué hace](#es-what) · [Inicio rápido](#es-start) · [Personalizar](#es-config) · [Cómo funciona](#es-how) · [Conceptos nuevos](#es-concepts) · [Estructura](#es-structure)

<a id="es-what"></a>
## Qué hace

- Grafo de proyectos: se puede ver en 3D, radial o plano. Hay también una lista en texto, para quien no pueda o no quiera usar el grafo.
- Filtro por tecnologías: al elegir varias, salen primero los proyectos que las usan todas y después los que usan algunas.
- Comparar una oferta: se pega el texto o se sube un PDF, y la web muestra qué tecnologías de la oferta están en los proyectos. Una parecida, como MariaDB si piden MySQL, cuenta la mitad.
- Comparar un CV: si cita alguno de estos proyectos, el grafo enseña solo esos, en el mismo orden.

El texto de la oferta o del CV no sale del navegador. Las tecnologías se buscan en un catálogo, así que las que no estén en él no se reconocen.

### Atajos de teclado

| Tecla | Acción |
| --- | --- |
| `1` `2` `3` | Vista 3D, radial o plana |
| `L` | Abrir o cerrar la lista |
| `O` | Comparar una oferta |
| `/` | Buscar |
| `R` | Girar o parar el grafo, en la vista 3D |
| `F` | Encuadrar todo |
| `+` `-` | Acercar o alejar |
| `H` | Mostrar u ocultar la barra |
| `Esc` | Cerrar el proyecto o quitar los filtros |

<a id="es-start"></a>
## Inicio rápido

Para ver la web en local solo hace falta Python 3 y `npm`.

```bash
git clone https://github.com/Kenobiiii/Kenobiiii.github.io.git && cd Kenobiiii.github.io
```

```bash
npm start
```

Se abre en `http://localhost:8080` y se para con `Ctrl+C`.

Volver a generar la lista de proyectos, con Node.js 22 o superior:

```bash
npm run index
```

Preparar la versión que se publica, en la carpeta `_site/`:

```bash
npm install
```

```bash
npm run build
```

Pasar los tests:

```bash
npm test
```

<a id="es-config"></a>
## Personalizar

En `config.js` se puede:

- cambiar el usuario de GitHub
- ocultar repos
- escribir una descripción para los proyectos que no la tengan en GitHub
- añadir o quitar tecnologías que no se han detectado bien
- indicar con qué otros nombres puede aparecer un proyecto en un CV

Para reconocer una tecnología nueva, se añade a `js/core/catalog.js`.

<a id="es-how"></a>
## Cómo funciona

```mermaid
flowchart LR
    A[Repos de GitHub] --> B[GitHub Actions: detectar tecnologías]
    B --> C[projects.json]
    C --> D[La web dibuja el grafo]
    A --> E[El navegador busca cambios]
    E --> D
```

Una vez al día y en cada push, GitHub Actions lee los archivos de cada repo y deduce sus tecnologías. Mira las dependencias, los Dockerfiles, las cabeceras de C y los imports de Python. El resultado se guarda en `data/projects.json`.

Al abrir la web se dibuja esa lista y se pregunta a GitHub si hay algo nuevo. Los repos que han cambiado se analizan en el propio navegador, con el mismo código. Al volver a una pestaña abierta se pregunta otra vez, si han pasado más de cinco minutos. Si GitHub no responde, se muestra la última lista y su fecha.

GitHub cuenta como propias las bibliotecas copiadas dentro de un repo. Por eso los lenguajes se calculan aquí, sin contar carpetas como `MLX42` o `node_modules`.

<a id="es-concepts"></a>
### Conceptos nuevos

**Dibujar en 3D sin GPU.** Cada nodo tiene una posición en 3D. Se gira según la cámara y se hace más pequeño cuanto más lejos está. Lo calcula todo el procesador:

```js
n.s = FOCAL / Math.max(0.4, FOCAL + (z2 / R) * depth);
n.sx = ox + x1 * n.s * zoom;
```

**Grafo dirigido por fuerzas.** Decide dónde va cada nodo sin colocarlos a mano. Los nodos se repelen y las líneas tiran de ellos como muelles. Después de 260 pasos, los proyectos que comparten tecnologías quedan cerca.

**Presupuesto por fotograma.** Para que el movimiento sea fluido, cada imagen tiene que estar lista en pocos milisegundos. El trabajo que no cabe se deja para las siguientes. Si el equipo es lento, la web baja la resolución y quita etiquetas mientras se mueve.

**Primer dibujo inmediato.** Las posiciones del grafo se calculan al publicar y van dentro de la página. El navegador lo dibuja al momento en SVG, y el Canvas lo sustituye cuando está listo.

**Service worker.** Es un programa que el navegador guarda y que puede responder en lugar de la red. Aquí conserva una copia de la web, así que las siguientes visitas cargan sin esperar.

**Límite de peticiones.** GitHub permite 60 consultas por hora sin identificarse. La web compara la fecha del último cambio de cada repo y solo analiza los que son distintos. Una visita normal gasta una.

<a id="es-structure"></a>
## Estructura

```
config.js                 usuario, repos ocultos y correcciones
index.html  css/          página y estilos
js/
  core/                   catálogo, detección, comparación y cámara
  data.js                 lista de proyectos y consulta a GitHub
  graph.js  layouts.js    dibujo y colocación del grafo
  prelude.js              primer dibujo, en SVG
  main.js  ui.js          estado e interfaz
  offer.js                comparación con una oferta o un CV
  sw.js                   copia de la web en el navegador
scripts/                  generan la lista de proyectos y la versión publicada
tests/                    tests de detección, comparación, CV y grafo
vendor/                   PDF.js
```

La tipografía es Jost, con licencia OFL, incluida en `fonts/`.

<a id="en"></a>
[ES](#es) | **EN**

# Kenobiiii.github.io

My portfolio: a website that shows my public GitHub projects as a graph, linked to the technologies they use. It updates itself and lets you compare a job offer with the projects. It is published at [kenobiiii.github.io](https://kenobiiii.github.io/).

## Technologies

- Website: JavaScript with ES modules, HTML and CSS, with no framework
- Graph: Canvas 2D
- PDF reading: PDF.js, included in the repo
- Tools: Node.js, esbuild and Node's test runner (`node --test`)
- Publishing: GitHub Actions and GitHub Pages

![Main page: sidebar on the left and project graph on the right](docs/captura.jpg)

[What it does](#en-what) · [Quick start](#en-start) · [Customise](#en-config) · [How it works](#en-how) · [New concepts](#en-concepts) · [Structure](#en-structure)

<a id="en-what"></a>
## What it does

- Project graph: it can be seen in 3D, radial or flat. There is also a text list, for anyone who cannot or would rather not use the graph.
- Filter by technology: when several are selected, projects that use all of them come first, followed by those that use some.
- Compare a job offer: paste the text or upload a PDF, and the website shows which technologies in the offer are in the projects. A similar one, such as MariaDB when MySQL is requested, counts half.
- Compare a CV: if it mentions any of these projects, the graph shows only those, in the same order.

The text of the offer or the CV never leaves the browser. Technologies are looked up in a catalogue, so the ones that are not in it are not recognised.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `1` `2` `3` | 3D, radial or flat view |
| `L` | Open or close the list |
| `O` | Compare a job offer |
| `/` | Search |
| `R` | Rotate or stop the graph, in the 3D view |
| `F` | Fit everything on screen |
| `+` `-` | Zoom in or out |
| `H` | Show or hide the sidebar |
| `Esc` | Close the project or clear the filters |

<a id="en-start"></a>
## Quick start

To see the website locally you only need Python 3 and `npm`.

```bash
git clone https://github.com/Kenobiiii/Kenobiiii.github.io.git && cd Kenobiiii.github.io
```

```bash
npm start
```

It opens at `http://localhost:8080` and stops with `Ctrl+C`.

Generate the list of projects again, with Node.js 22 or later:

```bash
npm run index
```

Prepare the published version, in the `_site/` folder:

```bash
npm install
```

```bash
npm run build
```

Run the tests:

```bash
npm test
```

<a id="en-config"></a>
## Customise

In `config.js` you can:

- change the GitHub user
- hide repos
- write a description for projects that have none on GitHub
- add or remove technologies that were not detected correctly
- list the other names a project may have in a CV

To recognise a new technology, add it to `js/core/catalog.js`.

<a id="en-how"></a>
## How it works

```mermaid
flowchart LR
    A[GitHub repos] --> B[GitHub Actions: detect technologies]
    B --> C[projects.json]
    C --> D[The website draws the graph]
    A --> E[The browser looks for changes]
    E --> D
```

Once a day and on every push, GitHub Actions reads the files of each repo and works out its technologies. It looks at dependencies, Dockerfiles, C headers and Python imports. The result is stored in `data/projects.json`.

When the website opens, it draws that list and asks GitHub whether there is anything new. Repos that have changed are analysed in the browser itself, with the same code. Returning to an open tab asks again, if more than five minutes have passed. If GitHub does not respond, the last list is shown with its date.

GitHub counts libraries copied into a repo as the author's own code. That is why languages are calculated here, leaving out folders such as `MLX42` or `node_modules`.

<a id="en-concepts"></a>
### New concepts

**Drawing in 3D without a GPU.** Each node has a position in 3D. It is rotated with the camera and made smaller the further away it is. The processor does all the maths:

```js
n.s = FOCAL / Math.max(0.4, FOCAL + (z2 / R) * depth);
n.sx = ox + x1 * n.s * zoom;
```

**Force-directed graph.** It decides where each node goes without placing them by hand. Nodes repel each other and the lines pull on them like springs. After 260 steps, projects that share technologies end up close together.

**Frame budget.** For smooth movement, each image has to be ready in a few milliseconds. Work that does not fit is left for the following ones. If the device is slow, the website lowers the resolution and hides labels while moving.

**Immediate first drawing.** The positions of the graph are calculated when publishing and travel inside the page. The browser draws it right away as SVG, and the Canvas replaces it when it is ready.

**Service worker.** A program that the browser stores and that can answer instead of the network. Here it keeps a copy of the website, so later visits load without waiting.

**Rate limiting.** GitHub allows 60 requests per hour without authentication. The website compares the date of the last change of each repo and only analyses the ones that differ. A normal visit uses one.

<a id="en-structure"></a>
## Structure

```
config.js                 user, hidden repos and corrections
index.html  css/          page and styles
js/
  core/                   catalogue, detection, matching and camera
  data.js                 list of projects and requests to GitHub
  graph.js  layouts.js    drawing and placement of the graph
  prelude.js              first drawing, as SVG
  main.js  ui.js          state and interface
  offer.js                comparison with a job offer or a CV
  sw.js                   copy of the website in the browser
scripts/                  generate the project list and the published version
tests/                    detection, matching, CV and graph tests
vendor/                   PDF.js
```

The typeface is Jost, under the OFL licence, included in `fonts/`.
