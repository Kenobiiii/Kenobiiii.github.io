// Primer dibujo de la web publicada: el grafo en SVG, con las posiciones ya calculadas.
// Va al principio de la página y pesa muy poco: se ve antes de que lleguen el resto del código y el lienzo,
// que después lo sustituye en el mismo sitio. build-site.mjs rellena FIRST. En local no se usa.
import { START, freeBox, projector } from './core/camera.js';
import { layout3d } from './layouts.js';

/* global FIRST */
const { colors, nodes, links } = FIRST;
globalThis.__positions = nodes.map((n) => n.slice(3));

// Con filtros en la dirección se ve otra vista: de esa se encarga main.js.
if (!location.hash) {
  const w = innerWidth;
  const h = innerHeight;
  const small = w <= 860;
  // El panel izquierdo aún no existe: estos son sus anchos en style.css, más el margen.
  const inset = { l: small ? 0 : w > 1100 ? 284 : 264, r: 0, t: small ? 52 : 0, b: 0 };
  const project = projector(w, h, inset, START, 1);
  const at = [...layout3d(new Map(nodes.map((n, i) => [i, n.slice(3)])), freeBox(w, h, inset)).values()].map((p) => project({}, p.x, p.y, p.z));

  // Pocas figuras muy grandes en lugar de muchas pequeñas: al navegador le cuesta mucho menos.
  const f = (v) => v.toFixed(1);
  const line = ['', ''];
  for (const [a, b, me] of links) line[me ? 1 : 0] += `M${f(at[a].sx)} ${f(at[a].sy)}L${f(at[b].sx)} ${f(at[b].sy)}`;
  const layers = [[0.7, 0.07], [0.42, 0.2], [0.25, 0.6]].map(([size, alpha]) => ({ size, alpha, d: colors.map(() => '') }));
  let core = '';
  const dot = (p, r) => `M${f(p.sx - r)} ${f(p.sy)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0`;
  nodes.forEach(([color, big, size], i) => {
    const r = size * 1.08 * at[i].s * (big ? 4.2 : 2.6);
    for (const l of layers) l.d[color] += dot(at[i], r * l.size);
    core += dot(at[i], r * 0.17);
  });
  const thin = 1 / Math.min(devicePixelRatio || 1, 2);
  const paths = line.map((d, i) => `<path d="${d}" fill="none" stroke="#8fa8e8" stroke-width="${thin}" stroke-opacity="${(i ? 0.22 : 0.42) * (thin < 1 ? 1.15 : 0.8)}"/>`);
  for (const l of layers) l.d.forEach((d, i) => d && paths.push(`<path d="${d}" fill="${colors[i]}" fill-opacity="${l.alpha}"/>`));
  document.getElementById('first').innerHTML = `${paths.join('')}<path d="${core}" fill="#fff"/>`;
} else document.getElementById('first').remove();
