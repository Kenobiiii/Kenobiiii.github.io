// Primer dibujo de la web publicada: el grafo en SVG, con las posiciones ya calculadas.
// Va al principio de la página y pesa muy poco: se ve antes de que lleguen el resto del código y el lienzo,
// que después lo sustituye en el mismo sitio. build-site.mjs rellena FIRST. En local no se usa.
import { START, freeBox, projector } from './core/camera.js';
import { haloStops } from './core/halo.js';
import { NIGHT, stars } from './core/stars.js';
import { layout3d } from './layouts.js';

/* global FIRST */
const { colors, nodes, links } = FIRST;
globalThis.__positions = nodes.map((n) => n.slice(3, 6));

// Con filtros en la dirección se ve otra vista: de esa se encarga main.js.
if (!location.hash) {
  const w = innerWidth;
  const h = innerHeight;
  const small = w <= 860;
  // El panel izquierdo aún no existe: estos son sus anchos en style.css, más el margen.
  const inset = { l: small ? 0 : w > 1100 ? 284 : 264, r: 0, t: small ? 52 : 0, b: 0 };
  const project = projector(w, h, inset, START, 1);
  const at = [...layout3d(new Map(nodes.map((n, i) => [i, n.slice(3, 6)])), freeBox(w, h, inset)).values()].map((p) => project({}, p.x, p.y, p.z));

  const dpr = Math.min(devicePixelRatio || 1, 2);
  const f = (v) => v.toFixed(1);
  const svg = document.getElementById('first');

  // Líneas agrupadas por opacidad, como en graph.js.
  const lines = {};
  for (const [a, b, me] of links) {
    const level = Math.round((me ? 0.22 : 0.42) * Math.min(1.3, ((at[a].s + at[b].s) / 2) ** 2) * (0.45 + 0.35 * dpr) * 20);
    lines[level] = `${lines[level] || ''}M${f(at[a].sx)} ${f(at[a].sy)}L${f(at[b].sx)} ${f(at[b].sy)}`;
  }
  let out = `<defs><linearGradient id="n" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${w * 0.4}" y2="${h}">${NIGHT.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  colors.forEach((c, i) => {
    out += `<radialGradient id="c${i}">${haloStops(c).map(([o, rgb, a]) => `<stop offset="${o}" stop-color="rgb(${rgb})" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
  });
  out += `</defs><rect width="${w}" height="${h}" fill="url(#n)"/><g></g>`;
  for (const level in lines) out += `<path d="${lines[level]}" fill="none" stroke="#8fa8e8" stroke-width="${1 / dpr}" stroke-opacity="${level / 20}"/>`;

  const order = nodes.map(([color, big, size, , , , name], i) => ({ ...at[i], color, big, name, me: !i, r: size * 1.08 * at[i].s })).sort((a, b) => a.s - b.s);
  for (const n of order) out += `<circle cx="${f(n.sx)}" cy="${f(n.sy)}" r="${f(n.r * (n.big ? 4.2 : 2.6))}" fill="url(#c${n.color})" opacity="${f(Math.min(1, 0.45 + 0.55 * n.s))}"/>`;

  // Nombres, con el mismo reparto que graph.js; el ancho se estima.
  let saved;
  try {
    saved = localStorage.getItem('portfolio-lang');
  } catch {}
  const en = saved ? saved === 'en' : !/^(es|ca|gl|eu)/i.test(navigator.language);
  const placed = [];
  for (const n of order.sort((a, b) => b.me - a.me || b.big - a.big || b.s - a.s)) {
    const name = Array.isArray(n.name) ? n.name[en ? 1 : 0] : n.name;
    const size = n.big ? 12 : 11;
    const half = (name.length * size * 0.5) / 2 + 2;
    const y = n.sy + n.r + 5;
    const b = [n.sx - half, y - 1, n.sx + half, y + size + 1];
    if (placed.some((p) => b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1])) continue;
    placed.push(b);
    out += `<text x="${f(n.sx)}" y="${f(y + size * 0.78)}" font-size="${size}" font-weight="${n.big ? 600 : 500}" fill="${n.big ? '#f4f1e6' : '#a3afd2'}" opacity="${f(Math.min(1, 0.35 + 0.65 * n.s))}">${name}</text>`;
  }
  svg.innerHTML = out;

  // Las estrellas, en cuanto el grafo está en pantalla: son muchas y no deben retrasarlo.
  requestAnimationFrame(() => setTimeout(() => {
    const sky = {};
    for (const s of stars(w, h)) {
      const key = `${s.color}" fill-opacity="${f(s.alpha)}`;
      sky[key] = `${sky[key] || ''}M${f(s.x)} ${f(s.y)}h${f(s.size)}v${f(s.size)}h${f(-s.size)}z`;
    }
    svg.querySelector('g').innerHTML = Object.entries(sky).map(([key, d]) => `<path fill="${key}" d="${d}"/>`).join('');
  }));
} else document.getElementById('first').remove();
