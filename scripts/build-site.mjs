// Prepara _site/ para publicar: estilos, código e índice van dentro de index.html.
// Así la web se ve con una sola descarga. En local no hace falta: `npm start` usa los archivos sueltos.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build, transform } from 'esbuild';
import { config } from '../config.js';
import { catalog, techName } from '../js/core/catalog.js';
import { withOverrides } from '../js/core/overrides.js';
import { look } from '../js/core/looks.js';
import { countTechs, structure } from '../js/core/structure.js';
import { forceUnit } from '../js/layouts.js';

const OUT = '_site';
const read = (p) => readFile(p, 'utf8');
const hash = (s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;

const options = { bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none' };
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
// La parte que consulta GitHub va aparte: se descarga cuando el grafo ya se ve.
await build({ ...options, entryPoints: ['js/data.js', 'js/offer.js'], outdir: `${OUT}/js` });
// Para pintar solo hacen falta los nombres del catálogo, no las reglas de detección ni de búsqueda.
const names = {
  name: 'catalogo-resumido',
  setup(b) {
    b.onLoad({ filter: /core\/catalog\.js$/ }, async ({ path }) => {
      const code = await read(path);
      const light = JSON.stringify(catalog.map(({ id, name, en, cat, fam }) => ({ id, name, en, cat, fam })));
      const from = code.indexOf('export const byId');
      const to = code.indexOf('const edge =');
      if (from < 0 || to < from) throw new Error('catalog.js ha cambiado de forma: revisa build-site.mjs');
      return { contents: `export const catalog = ${light};\n${code.slice(from, to)}` };
    });
  },
};
// El resto espera a que el primer dibujo esté en pantalla.
const afterPaint = 'if(!document.hidden)await new Promise(r=>{requestAnimationFrame(()=>setTimeout(r));setTimeout(r,300)});';
const { outputFiles } = await build({ ...options, entryPoints: ['js/main.js'], write: false, external: ['./data.js', './offer.js'], plugins: [names], banner: { js: afterPaint } });
// «</script» dentro del código cerraría la etiqueta antes de tiempo.
const safe = (code) => code.trim().replace(/<\/script/gi, '<\\/script');
const js = safe(outputFiles[0].text).replace('"./data.js"', '"./js/data.js"').replace('"./offer.js"', '"./js/offer.js"');
const css = (await transform((await read('css/style.css')).replaceAll('../fonts/', 'fonts/'), { loader: 'css', minify: true })).code.trim();
const index = JSON.parse(await read('data/projects.json'));
// Lo que no se ve al entrar llega después con data/projects.json.
for (const p of index.projects) {
  delete p.why;
  if (config.overrides[p.name]?.description) delete p.readme;
}
const json = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const data = json(index);

// Primer dibujo: cada nodo con su color, tamaño y posición ya calculados.
const projects = index.projects.map((p) => withOverrides(p, config));
const { nodes, links } = structure(projects);
const unit = forceUnit(nodes, links, 3);
const at = new Map(nodes.map((n, i) => [n.id, i]));
const round = (v) => Math.round(v * 1000) / 1000;
const colors = [...new Set(nodes.map((n) => look(n, countTechs(projects)).color))];
// El nombre, o [español, inglés] si cambia. Va dentro de un SVG: se escapa.
const label = (n) => {
  const text = (lang) => (n.kind === 'me' ? 'Pablo' : n.kind === 'project' ? n.project.name : techName(n.tech, lang)).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return text('es') === text('en') ? text('es') : [text('es'), text('en')];
};
const FIRST = JSON.stringify({
  colors,
  nodes: nodes.map((n) => {
    const { color, r } = look(n, countTechs(projects));
    return [colors.indexOf(color), n.kind === 'tech' ? 0 : 1, round(r), ...unit.get(n.id).map(round), label(n)];
  }),
  links: links.map((l) => [at.get(l.a), at.get(l.b), ...(l.kind === 'me' ? [1] : [])]),
});
const prelude = await build({ ...options, format: 'iife', entryPoints: ['js/prelude.js'], write: false, define: { FIRST } });
const first = safe(prelude.outputFiles[0].text);

let html = (await read('index.html')).replace(/\n\s+/g, '\n');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error(`index.html ya no contiene: ${from}`);
  html = html.replace(from, () => to);
};
// Orden de llegada: lo justo para dibujar el grafo, después los estilos y los paneles, y al final el resto.
const rule = (start) => {
  const from = css.indexOf(start);
  if (from < 0) throw new Error(`style.css ya no contiene: ${start}`);
  return css.slice(from, css.indexOf('}', from) + 1);
};
const critical = `${rule('@font-face{')}:root{--bg:${css.match(/--bg:\s*([^;]+)/)[1]}}${rule('html,body{')}${rule('#graph{')}${rule('#first{')}${rule('#first text{')}`;
swap('<link rel="stylesheet" href="css/style.css">', `<style>${critical}</style>`);
swap('<canvas id="graph" role="img"></canvas>', `<canvas id="graph" role="img"></canvas><svg id="first" aria-hidden="true"></svg><script>${first}</script><style>${css}</style>`);
swap('<link rel="modulepreload" href="js/graph.js">\n', '');
swap('<script type="module" src="js/main.js"></script>', `<script id="index-data" type="application/json">${data}</script>\n<script type="module">${js}</script>`);
// La política de seguridad solo admite este código y estos estilos exactos.
swap("default-src 'self';", `default-src 'self'; script-src 'self' ${hash(first)} ${hash(js)}; style-src 'self' ${hash(critical)} ${hash(css)};`);

for (const dir of ['data', 'fonts', 'vendor']) await cp(dir, `${OUT}/${dir}`, { recursive: true });

// La versión cambia con el contenido: así el navegador sabe cuándo renovar su copia.
const extra = ['js/data.js', 'js/offer.js', 'data/projects.json', 'fonts/jost.woff2'];
const sum = createHash('sha256').update(html).update(await read('js/sw.js'));
for (const file of extra) sum.update(await readFile(`${OUT}/${file}`));
const version = sum.digest('hex').slice(0, 12);
swap('<html lang="es">', `<html lang="es" data-version="${version}">`);
await writeFile(`${OUT}/index.html`, html);
await writeFile(`${OUT}/sw.js`, `const VERSION = '${version}';\nconst FILES = ${JSON.stringify(['./', ...extra])};\n${await read('js/sw.js')}`);
console.log(`${OUT}/index.html: ${Math.round(Buffer.byteLength(html) / 1024)} KB`);
