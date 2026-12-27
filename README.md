<a id="es"></a>
**ES** | [EN](#en)

# Kenobiiii.github.io

Web personal que muestra mis proyectos públicos de GitHub en un grafo. Se actualiza sola al abrirla, se puede filtrar por tecnologías y permite comparar una oferta de trabajo con los proyectos. Está publicada en [kenobiiii.github.io](https://kenobiiii.github.io/).

![Página principal: barra lateral a la izquierda y grafo de proyectos a la derecha](docs/captura.jpg)

## Tecnologías

- JavaScript con módulos ES, HTML y CSS, sin framework
- Canvas 2D para el grafo
- Node.js para generar el índice y para los tests (`node --test`)
- esbuild para unir la web en un solo archivo al publicar
- GitHub Actions y GitHub Pages
- PDF.js, incluido en `vendor/`, para leer ofertas y CV en PDF
- Tipografía Jost (licencia OFL), incluida en `fonts/`

## Explicación

Una Action genera `data/projects.json` cada día y en cada push. Lee el árbol de archivos de cada repo y unos pocos ficheros clave: dependencias, Dockerfiles, cabeceras de C e imports de Python. Con eso deduce las tecnologías.

Al abrir la web se pinta ese índice y se hace una petición a GitHub con la lista de repos. Los que son nuevos o han cambiado se analizan en el navegador con el mismo código que usa la Action. El resultado se guarda en `localStorage`. Si GitHub no responde, se muestra el último índice y su fecha.

GitHub cuenta como propias las librerías copiadas dentro de un repo. Por eso los lenguajes se calculan aquí, sin carpetas como `MLX42` o `node_modules`.

Al filtrar, las tecnologías elegidas quedan a la izquierda y los proyectos en una lista a la derecha, unidos por curvas. Primero van los que las usan todas, con las curvas en dorado, y después los que solo usan algunas, agrupados por cuáles. Al comparar una oferta, una tecnología parecida (MariaDB si piden MySQL) cuenta la mitad que una exacta y se marca como similar. El texto de la oferta no sale del navegador. La búsqueda se basa en un catálogo, así que una tecnología que no esté en él no se reconoce.

En el mismo sitio se puede poner un CV. Si cita alguno de estos proyectos, el grafo enseña solo esos, en el orden del CV y con las tecnologías del CV que usa cada uno. Se buscan por el nombre del repo y por los otros nombres anotados en `config.js` (un CV dice «Servidor IRC», no `ft_irc`). Si no cita ninguno, se compara por tecnologías, igual que una oferta. El enlace resultante solo guarda tecnologías y nombres de proyectos, nada más del CV.

### La página

La barra lateral es solo texto en dos columnas: a la izquierda las categorías y al lado las tecnologías de la que está abierta. Se pueden elegir varias tecnologías a la vez y lo elegido se marca en dorado. Arriba está la comparación con una oferta, que admite texto pegado, PDF o TXT. Abajo se cambia de vista (3D, radial, plano o lista), de idioma y se oculta la barra.

Los resultados y la ficha de cada proyecto se abren en un panel a la derecha. En el móvil la barra se abre con un botón y se cierra al tocar fuera o con «Ver proyectos», el panel sale por abajo y la comparación con una oferta tiene su propio botón sobre el grafo.

La lista muestra los mismos proyectos en texto, para quien no pueda o no quiera usar el grafo. Con el teclado:

| Tecla | Acción |
|---|---|
| `1`, `2`, `3` | Vista 3D, radial o plana |
| `L` | Abrir o cerrar la lista |
| `O` | Comparar una oferta |
| `/` | Buscar |
| `R` | Girar o parar el grafo, en la vista 3D |
| `F` | Encuadrar todo |
| `+`, `-` | Acercar o alejar |
| `H` | Mostrar u ocultar la barra |
| `Esc` | Cerrar el proyecto o quitar los filtros |

### Conceptos nuevos

**Proyección en perspectiva sin GPU.** Cada nodo tiene coordenadas en 3D. Se rotan con la cámara y se escalan según la profundidad, todo con aritmética en la CPU:

```js
const s = FOCAL / Math.max(0.4, FOCAL + (z2 / R) * d);
return { sx: ox + x1 * s * zoom, sy: oy + y1 * s * zoom, s };
```

El lienzo se crea con `willReadFrequently`, que pide al navegador dibujar en memoria normal. Solo se repinta cuando algo cambia. El cielo y los halos se pintan una vez en lienzos aparte y después solo se copian.

**Grafo dirigido por fuerzas.** Los nodos se repelen y los enlaces tiran como muelles. Tras 260 pasos con movimientos cada vez más pequeños, los proyectos que comparten tecnologías quedan cerca. Las posiciones se guardan en `Float64Array` para no crear objetos en cada paso.

**Presupuesto por fotograma.** Preparar etiquetas y halos cuesta más que copiarlos. En cada fotograma se dedican como mucho unos milisegundos a preparar etiquetas nuevas y el resto queda para los siguientes. Los halos se preparan entre un fotograma y otro, y mientras tanto se usa el de tamaño más parecido. Al pulsar un filtro, la barra, el grafo y el panel de resultados se actualizan en fotogramas distintos. Las líneas miden un píxel físico exacto, que en la CPU cuesta varias veces menos que un grosor de 1,5 o 2.

**Niveles de detalle.** El grafo mide lo que tarda cada fotograma. Si un equipo va justo, baja la resolución y, en los más lentos, quita etiquetas mientras se mueve y las completa al parar. Cuando vuelve a sobrar tiempo, recupera la nitidez.

**Primer dibujo antes que el resto.** Al publicar, `scripts/build-site.mjs` pone al principio de `index.html` el código de `js/prelude.js` y las posiciones de la vista 3D ya calculadas. Con los primeros 5 KB el navegador ya muestra el grafo en SVG, con su fondo y sus nombres. El lienzo se prueba debajo y lo sustituye cuando va fluido. Lo que consulta GitHub y lo que analiza ofertas se descarga después.

**Copia en el navegador.** Un service worker (`js/sw.js`) guarda la web, así que las siguientes visitas no esperan a la red. Cada publicación cambia la versión: el navegador descarga la copia nueva en segundo plano y la enseña en la visita siguiente.

**Límite de peticiones.** La API de GitHub permite 60 peticiones por hora sin identificarse. Comparar la fecha del último push evita volver a analizar lo que no ha cambiado, y una visita normal gasta una sola petición.

## Estructura

```
config.js               usuario, repos ocultos y correcciones por repo
index.html, css/        página y estilos
js/core/                catálogo, detección, comparación y cámara (Node y navegador)
js/data.js              índice publicado y actualización desde GitHub
js/prelude.js           primer dibujo de la página, en SVG
js/graph.js             dibujo del grafo en Canvas 2D
js/theme.js             colores, cielo de fondo y halos
js/layouts.js           colocación de los nodos
js/main.js, ui.js       estado e interfaz
js/offer.js, i18n.js    oferta o CV y textos ES/EN
js/sw.js                copia de la web en el navegador
scripts/build-index.mjs genera data/projects.json
scripts/build-site.mjs  une la web en _site/ para publicarla
tests/                  tests de detección, comparación, ofertas y CV
```

## Uso

Generar el índice (hace falta Node.js 22 o superior):

```bash
npm run index
```

Arrancar la web en `http://localhost:8080` (se para con Ctrl+C):

```bash
npm start
```

Preparar la versión que se publica, en `_site/` (la Action lo hace sola):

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

Para ocultar un repo, cambiar su descripción, corregir sus tecnologías o indicar cómo lo llama un CV se edita `config.js`. Para reconocer una tecnología nueva se añade a `js/core/catalog.js`.

<a id="en"></a>
[ES](#es) | **EN**

# Kenobiiii.github.io

Personal website that shows my public GitHub projects as a graph. It updates itself when opened, can be filtered by technology and lets you compare a job offer with the projects. It is published at [kenobiiii.github.io](https://kenobiiii.github.io/).

![Main page: sidebar on the left and project graph on the right](docs/captura.jpg)

## Technologies

- JavaScript with ES modules, HTML and CSS, with no framework
- Canvas 2D for the graph
- Node.js to generate the index and run the tests (`node --test`)
- esbuild to bundle the website into a single file when publishing
- GitHub Actions and GitHub Pages
- PDF.js, included in `vendor/`, to read job offers and CVs in PDF
- Jost typeface (OFL licence), included in `fonts/`

## Explanation

An Action generates `data/projects.json` every day and on every push. It reads each repo's file tree and a few key files: dependencies, Dockerfiles, C headers and Python imports. The technologies are worked out from those.

When the website opens, it draws that index and makes one request to GitHub for the list of repos. New or changed ones are analysed in the browser with the same code the Action uses. The result is stored in `localStorage`. If GitHub does not respond, the last index is shown with its date.

GitHub counts libraries copied into a repo as the author's own code. That is why languages are calculated here, leaving out folders such as `MLX42` or `node_modules`.

When filtering, the selected technologies are placed on the left and the projects in a list on the right, joined by curves. Projects that use all of them come first, with golden curves, followed by those that use only some, grouped by which ones. When comparing a job offer, a similar technology (MariaDB when MySQL is requested) counts half as much as an exact one and is marked as similar. The text of the offer never leaves the browser. The search relies on a catalogue, so a technology that is not in it will not be recognised.

A CV can be used in the same place. If it mentions any of these projects, the graph shows only those, in the order of the CV and with the technologies from the CV that each one uses. They are searched by repository name and by the other names listed in `config.js` (a CV says "IRC server", not `ft_irc`). If it mentions none, it is compared by technologies, like a job offer. The resulting link only keeps technologies and project names, nothing else from the CV.

### The page

The sidebar is just text in two columns: categories on the left and, next to them, the technologies of the open one. Several technologies can be selected at once, and the selection is shown in gold. The job offer comparison is at the top and accepts pasted text, PDF or TXT. The controls at the bottom change the view (3D, radial, flat or list) and the language, and hide the sidebar.

Results and project details open in a panel on the right. On mobile, the sidebar opens with a button and closes by tapping outside it or on "See projects", the panel comes up from the bottom and the job offer comparison has its own button over the graph.

The list shows the same projects as text, for anyone who cannot or would rather not use the graph. Keyboard shortcuts:

| Key | Action |
|---|---|
| `1`, `2`, `3` | 3D, radial or flat view |
| `L` | Open or close the list |
| `O` | Compare a job offer |
| `/` | Search |
| `R` | Rotate or stop the graph, in the 3D view |
| `F` | Fit everything on screen |
| `+`, `-` | Zoom in or out |
| `H` | Show or hide the sidebar |
| `Esc` | Close the project or clear the filters |

### New concepts

**Perspective projection without a GPU.** Each node has 3D coordinates. They are rotated with the camera and scaled by depth, all with CPU arithmetic:

```js
const s = FOCAL / Math.max(0.4, FOCAL + (z2 / R) * d);
return { sx: ox + x1 * s * zoom, sy: oy + y1 * s * zoom, s };
```

The canvas is created with `willReadFrequently`, which asks the browser to draw in normal memory. It is only repainted when something changes. The sky and the halos are painted once on separate canvases and then just copied.

**Force-directed graph.** Nodes repel each other and links pull like springs. After 260 steps with smaller and smaller movements, projects that share technologies end up close together. Positions are kept in a `Float64Array` so no objects are created on each step.

**Frame budget.** Preparing labels and halos costs more than copying them. Each frame spends at most a few milliseconds preparing new labels and leaves the rest for the following frames. Halos are prepared between frames, and the closest size available is used in the meantime. When a filter is clicked, the sidebar, the graph and the results panel are updated in separate frames. Lines are exactly one physical pixel wide, which costs the CPU several times less than a width of 1.5 or 2.

**Levels of detail.** The graph measures how long each frame takes. If a device struggles, it lowers the resolution and, on the slowest ones, hides labels while moving and completes them when it stops. When there is time to spare again, it gets its sharpness back.

**First drawing before everything else.** When publishing, `scripts/build-site.mjs` puts the code of `js/prelude.js` and the precomputed positions of the 3D view at the start of `index.html`. With the first 5 KB the browser already shows the graph as SVG, with its background and names. The canvas is tested underneath and replaces it once it runs smoothly. The code that queries GitHub and the code that analyses job offers are downloaded afterwards.

**Copy in the browser.** A service worker (`js/sw.js`) stores the website, so later visits do not wait for the network. Each deployment changes the version: the browser downloads the new copy in the background and shows it on the next visit.

**Rate limiting.** The GitHub API allows 60 requests per hour without authentication. Comparing the date of the last push avoids analysing again what has not changed, so a normal visit uses a single request.

## Structure

```
config.js               user, hidden repos and per-repo corrections
index.html, css/        page and styles
js/core/                catalogue, detection, matching and camera (Node and browser)
js/data.js              published index and updates from GitHub
js/prelude.js           first drawing of the page, as SVG
js/graph.js             graph drawing on Canvas 2D
js/theme.js             colours, background sky and halos
js/layouts.js           node placement
js/main.js, ui.js       state and interface
js/offer.js, i18n.js    job offer or CV and ES/EN texts
js/sw.js                copy of the website in the browser
scripts/build-index.mjs generates data/projects.json
scripts/build-site.mjs  bundles the website into _site/ for publishing
tests/                  detection, matching, job offer and CV tests
```

## Usage

Generate the index (requires Node.js 22 or later):

```bash
npm run index
```

Start the website at `http://localhost:8080` (stop it with Ctrl+C):

```bash
npm start
```

Prepare the published version in `_site/` (the Action does it automatically):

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

To hide a repo, change its description, correct its technologies or set the names a CV gives it, edit `config.js`. To recognise a new technology, add it to `js/core/catalog.js`.
