<a id="es"></a>
**ES** | [EN](#en)

# Kenobiiii.github.io

Web personal que muestra mis proyectos públicos de GitHub en un grafo. Se actualiza sola al abrirla, se puede filtrar por tecnologías y permite comparar una oferta de trabajo con los proyectos. Está publicada en [kenobiiii.github.io](https://kenobiiii.github.io/).

## Tecnologías

- JavaScript con módulos ES, HTML y CSS, sin framework
- Canvas 2D para el grafo
- Node.js para generar el índice y para los tests (`node --test`)
- esbuild para unir la web en un solo archivo al publicar
- GitHub Actions y GitHub Pages
- PDF.js, incluido en `vendor/`, para leer ofertas en PDF
- Tipografía Jost (licencia OFL), incluida en `fonts/`

## Explicación

Una Action genera `data/projects.json` cada día y en cada push. Lee el árbol de archivos de cada repo y unos pocos ficheros clave: dependencias, Dockerfiles, cabeceras de C e imports de Python. Con eso deduce las tecnologías.

Al abrir la web se pinta ese índice y se hace una petición a GitHub con la lista de repos. Los que son nuevos o han cambiado se analizan en el navegador con el mismo código que usa la Action. El resultado se guarda en `localStorage`. Si GitHub no responde, se muestra el último índice y su fecha.

GitHub cuenta como propias las librerías copiadas dentro de un repo. Por eso los lenguajes se calculan aquí, sin carpetas como `MLX42` o `node_modules`.

Al filtrar, los proyectos que usan todas las tecnologías elegidas van al centro y los que solo usan algunas se colocan alrededor de la suya. Al comparar una oferta, una tecnología parecida (MariaDB si piden MySQL) cuenta la mitad que una exacta y se marca como similar. El texto de la oferta no sale del navegador. La búsqueda se basa en un catálogo, así que una tecnología que no esté en él no se reconoce.

### Conceptos nuevos

**Proyección en perspectiva sin GPU.** Cada nodo tiene coordenadas en 3D. Se rotan con la cámara y se escalan según la profundidad, todo con aritmética en la CPU:

```js
const s = FOCAL / Math.max(0.4, FOCAL + (z2 / R) * d);
return { sx: ox + x1 * s * zoom, sy: oy + y1 * s * zoom, s };
```

El lienzo se crea con `willReadFrequently`, que pide al navegador dibujar en memoria normal. Solo se repinta cuando algo cambia. El cielo y los halos se pintan una vez en lienzos aparte y después solo se copian.

**Grafo dirigido por fuerzas.** Los nodos se repelen y los enlaces tiran como muelles. Tras 260 pasos con movimientos cada vez más pequeños, los proyectos que comparten tecnologías quedan cerca. Las posiciones se guardan en `Float64Array` para no crear objetos en cada paso.

**Presupuesto por fotograma.** Preparar etiquetas y halos cuesta más que copiarlos. En cada fotograma se dedican como mucho unos milisegundos a preparar los nuevos y el resto queda para los siguientes. Las líneas miden un píxel físico exacto, que en la CPU cuesta varias veces menos que un grosor de 1,5 o 2.

**Niveles de detalle.** El grafo mide lo que tarda cada fotograma. Si un equipo va justo, baja la resolución y, en los más lentos, quita etiquetas mientras se mueve y las completa al parar. Cuando vuelve a sobrar tiempo, recupera la nitidez.

**Primer dibujo antes que el resto.** Al publicar, `scripts/build-site.mjs` pone al principio de `index.html` el código de `js/prelude.js` y las posiciones de la vista 3D ya calculadas. Con los primeros 5 KB el navegador ya muestra el grafo en SVG, con su fondo y sus nombres. El lienzo se prueba debajo y lo sustituye cuando va fluido. Lo que consulta GitHub y lo que analiza ofertas se descarga después.

**Copia en el navegador.** Un service worker (`js/sw.js`) guarda la web, así que las siguientes visitas no esperan a la red. Cada publicación cambia la versión: el navegador descarga la copia nueva en segundo plano y la enseña en la visita siguiente.

**Límite de peticiones.** La API de GitHub permite 60 peticiones por hora sin identificarse. Comparar la fecha del último push evita volver a analizar lo que no ha cambiado, y una visita normal gasta una sola petición.

## Estructura

```
config.js               usuario, repos ocultos y correcciones por repo
index.html, css/        página y estilos
js/core/                catálogo, detección y comparación (Node y navegador)
js/data.js              índice publicado y actualización desde GitHub
js/graph.js             dibujo del grafo en Canvas 2D
js/theme.js             colores, cielo de fondo y halos
js/layouts.js           colocación de los nodos
js/main.js, ui.js       estado e interfaz
js/offer.js, i18n.js    oferta de trabajo y textos ES/EN
scripts/build-index.mjs genera data/projects.json
scripts/build-site.mjs  une la web en _site/ para publicarla
tests/                  tests de detección, comparación y ofertas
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

Para ocultar un repo, cambiar su descripción o corregir sus tecnologías se edita `config.js`. Para reconocer una tecnología nueva se añade a `js/core/catalog.js`.

<a id="en"></a>
[ES](#es) | **EN**

# Kenobiiii.github.io

Personal website that shows my public GitHub projects as a graph. It updates itself when opened, can be filtered by technology and lets you compare a job offer with the projects. It is published at [kenobiiii.github.io](https://kenobiiii.github.io/).

## Technologies

- JavaScript with ES modules, HTML and CSS, with no framework
- Canvas 2D for the graph
- Node.js to generate the index and run the tests (`node --test`)
- esbuild to bundle the website into a single file when publishing
- GitHub Actions and GitHub Pages
- PDF.js, included in `vendor/`, to read job offers in PDF
- Jost typeface (OFL licence), included in `fonts/`

## Explanation

An Action generates `data/projects.json` every day and on every push. It reads each repo's file tree and a few key files: dependencies, Dockerfiles, C headers and Python imports. The technologies are worked out from those.

When the website opens, it draws that index and makes one request to GitHub for the list of repos. New or changed ones are analysed in the browser with the same code the Action uses. The result is stored in `localStorage`. If GitHub does not respond, the last index is shown with its date.

GitHub counts libraries copied into a repo as the author's own code. That is why languages are calculated here, leaving out folders such as `MLX42` or `node_modules`.

When filtering, projects that use every selected technology go to the centre, and those that use only some are placed around theirs. When comparing a job offer, a similar technology (MariaDB when MySQL is requested) counts half as much as an exact one and is marked as similar. The text of the offer never leaves the browser. The search relies on a catalogue, so a technology that is not in it will not be recognised.

### New concepts

**Perspective projection without a GPU.** Each node has 3D coordinates. They are rotated with the camera and scaled by depth, all with CPU arithmetic:

```js
const s = FOCAL / Math.max(0.4, FOCAL + (z2 / R) * d);
return { sx: ox + x1 * s * zoom, sy: oy + y1 * s * zoom, s };
```

The canvas is created with `willReadFrequently`, which asks the browser to draw in normal memory. It is only repainted when something changes. The sky and the halos are painted once on separate canvases and then just copied.

**Force-directed graph.** Nodes repel each other and links pull like springs. After 260 steps with smaller and smaller movements, projects that share technologies end up close together. Positions are kept in a `Float64Array` so no objects are created on each step.

**Frame budget.** Preparing labels and halos costs more than copying them. Each frame spends at most a few milliseconds preparing new ones and leaves the rest for the following frames. Lines are exactly one physical pixel wide, which costs the CPU several times less than a width of 1.5 or 2.

**Levels of detail.** The graph measures how long each frame takes. If a device struggles, it lowers the resolution and, on the slowest ones, hides labels while moving and completes them when it stops. When there is time to spare again, it gets its sharpness back.

**First drawing before everything else.** When publishing, `scripts/build-site.mjs` puts the code of `js/prelude.js` and the precomputed positions of the 3D view at the start of `index.html`. With the first 5 KB the browser already shows the graph as SVG, with its background and names. The canvas is tested underneath and replaces it once it runs smoothly. The code that queries GitHub and the code that analyses job offers are downloaded afterwards.

**Copy in the browser.** A service worker (`js/sw.js`) stores the website, so later visits do not wait for the network. Each deployment changes the version: the browser downloads the new copy in the background and shows it on the next visit.

**Rate limiting.** The GitHub API allows 60 requests per hour without authentication. Comparing the date of the last push avoids analysing again what has not changed, so a normal visit uses a single request.

## Structure

```
config.js               user, hidden repos and per-repo corrections
index.html, css/        page and styles
js/core/                catalogue, detection and matching (Node and browser)
js/data.js              published index and updates from GitHub
js/graph.js             graph drawing on Canvas 2D
js/theme.js             colours, background sky and halos
js/layouts.js           node placement
js/main.js, ui.js       state and interface
js/offer.js, i18n.js    job offer and ES/EN texts
scripts/build-index.mjs generates data/projects.json
scripts/build-site.mjs  bundles the website into _site/ for publishing
tests/                  detection, matching and job offer tests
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

To hide a repo, change its description or correct its technologies, edit `config.js`. To recognise a new technology, add it to `js/core/catalog.js`.
