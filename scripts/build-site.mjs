// Prepara _site/ para publicar: estilos, código e índice van dentro de index.html.
// Así la web se ve con una sola descarga. En local no hace falta: `npm start` usa los archivos sueltos.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { build, transform } from 'esbuild';

const OUT = '_site';
const read = (p) => readFile(p, 'utf8');
const hash = (s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`;

const options = { bundle: true, minify: true, format: 'esm', target: 'es2022', legalComments: 'none' };
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
// La parte que consulta GitHub va aparte: se descarga cuando el grafo ya se ve.
await build({ ...options, entryPoints: ['js/data.js'], outfile: `${OUT}/js/data.js` });
const { outputFiles } = await build({ ...options, entryPoints: ['js/main.js'], write: false, external: ['./data.js'] });
// «</script» dentro del código cerraría la etiqueta antes de tiempo.
const js = outputFiles[0].text.trim().replace('"./data.js"', '"./js/data.js"').replace(/<\/script/gi, '<\\/script');
const css = (await transform((await read('css/style.css')).replaceAll('../fonts/', 'fonts/'), { loader: 'css', minify: true })).code.trim();
const index = JSON.parse(await read('data/projects.json'));
const data = JSON.stringify(index).replace(/</g, '\\u003c');

let html = await read('index.html');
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
for (const dir of ['fonts', 'vendor']) await cp(dir, `${OUT}/${dir}`, { recursive: true });
console.log(`${OUT}/index.html: ${Math.round(Buffer.byteLength(html) / 1024)} KB`);
