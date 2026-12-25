// Prepara _site/ para publicar: estilos, código e índice van dentro de index.html.
// Así la web se ve con una sola descarga. En local no hace falta: `npm start` usa los archivos sueltos.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build, transform } from 'esbuild';
import { config } from '../config.js';
import { catalog } from '../js/core/catalog.js';
import { withOverrides } from '../js/core/overrides.js';
import { structure } from '../js/core/structure.js';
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
const { outputFiles } = await build({ ...options, entryPoints: ['js/main.js'], write: false, external: ['./data.js', './offer.js'], plugins: [names] });
// «</script» dentro del código cerraría la etiqueta antes de tiempo.
const js = outputFiles[0].text.trim().replace('"./data.js"', '"./js/data.js"').replace('"./offer.js"', '"./js/offer.js"').replace(/<\/script/gi, '<\\/script');
const css = (await transform((await read('css/style.css')).replaceAll('../fonts/', 'fonts/'), { loader: 'css', minify: true })).code.trim();
const index = JSON.parse(await read('data/projects.json'));
// Lo que no se ve al entrar llega después con data/projects.json.
for (const p of index.projects) {
  delete p.why;
  if (config.overrides[p.name]?.description) delete p.readme;
}
const { nodes, links } = structure(index.projects.map((p) => withOverrides(p, config)));
index.positions = Object.fromEntries([...forceUnit(nodes, links, 3)].map(([id, xyz]) => [id, xyz.map((v) => Math.round(v * 1000) / 1000)]));
const data = JSON.stringify(index).replace(/</g, '\\u003c');

let html = (await read('index.html')).replace(/\n\s+/g, '\n');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error(`index.html ya no contiene: ${from}`);
  html = html.replace(from, () => to);
};
swap('<link rel="stylesheet" href="css/style.css">', `<style>${css}</style>`);
swap('<link rel="modulepreload" href="js/graph.js">\n', '');
swap('<script type="module" src="js/main.js"></script>', `<script id="index-data" type="application/json">${data}</script>\n<script type="module">${js}</script>`);
// La política de seguridad solo admite este código y estos estilos exactos.
swap("default-src 'self';", `default-src 'self'; script-src 'self' ${hash(js)}; style-src 'self' ${hash(css)};`);

await writeFile(`${OUT}/index.html`, html);
for (const dir of ['data', 'fonts', 'vendor']) await cp(dir, `${OUT}/${dir}`, { recursive: true });
console.log(`${OUT}/index.html: ${Math.round(Buffer.byteLength(html) / 1024)} KB`);
