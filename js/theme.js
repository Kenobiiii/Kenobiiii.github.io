// Aspecto del grafo: cielo nocturno, con los proyectos como estrellas.
// Lo costoso (fondo y halos) se pinta una vez y después solo se copia, que a la CPU le cuesta poco.

import { haloStops } from './core/halo.js';
import { NIGHT, stars } from './core/stars.js';

export const theme = {
  font: 'Jost',
  bg: '#070b1c',
  line: '#8fa8e8',
  ink: '#f4f1e6',
  soft: '#a3afd2',
  accent: '#ffd98a',
  accentRgb: '255, 217, 138',
};

const TAU = Math.PI * 2;
const HALO = 96; // píxeles del halo ya pintado

function canvas(w, h, options) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true, ...options })];
}

const halos = new Map();
function halo(color) {
  if (!halos.has(color)) {
    const [c, ctx] = canvas(HALO, HALO);
    const g = ctx.createRadialGradient(HALO / 2, HALO / 2, 0, HALO / 2, HALO / 2, HALO / 2);
    for (const [at, rgb, alpha] of haloStops(color)) g.addColorStop(at, `rgba(${rgb},${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, HALO, HALO);
    halos.set(color, c);
  }
  return halos.get(color);
}

// Halos ya reducidos a su tamaño final en píxeles físicos: copiarlos así cuesta un tercio que escalarlos.
// Los que faltan se crean entre fotogramas; mientras tanto vale el de tamaño más parecido.
const STEP = Math.log(1.06);
const sized = new Map();
const wanted = new Map();
let pixels = 0;
let working = 0;
let onReady = () => {};
/** `fn` se llama cuando ya están todos los halos que faltaban. */
export const whenHalosReady = (fn) => (onReady = fn);

function makeHalos() {
  const end = performance.now() + 3;
  for (const [key, [color, step]] of wanted) {
    const size = Math.round(Math.exp(step * STEP));
    if (pixels > 5e6) {
      sized.clear();
      pixels = 0;
    }
    const [c, ctx] = canvas(size, size);
    ctx.drawImage(halo(color), 0, 0, size, size);
    ctx.getImageData(0, 0, 1, 1); // que se pinte ahora y no dentro de un fotograma
    sized.set(key, c);
    pixels += size * size;
    wanted.delete(key);
    if (performance.now() > end) break;
  }
  working = wanted.size ? setTimeout(makeHalos) : 0;
  if (!working) onReady();
}

function haloAt(color, step) {
  const exact = sized.get(color + step);
  if (exact) return exact;
  wanted.set(color + step, [color, step]);
  working ||= setTimeout(makeHalos);
  for (let i = 1; i < 5; i++) {
    const near = sized.get(color + (step - i)) || sized.get(color + (step + i));
    if (near) return near;
  }
  return null;
}

/** Pinta un nodo ya proyectado (sx, sy) con radio r. El lienzo está en píxeles físicos. */
export function paintNode(ctx, n, r, dpr) {
  if (n.hollow) {
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 1.4 * dpr;
    ctx.beginPath();
    ctx.arc(n.sx * dpr, n.sy * dpr, r * dpr, 0, TAU);
    ctx.stroke();
    return;
  }
  const size = Math.max(2, r * dpr * (n.kind === 'tech' && !n.hub ? 5.2 : 8.4));
  const image = haloAt(n.color, Math.round(Math.log(size) / STEP));
  if (image) ctx.drawImage(image, Math.round(n.sx * dpr - image.width / 2), Math.round(n.sy * dpr - image.width / 2));
  else ctx.drawImage(halo(n.color), n.sx * dpr - size / 2, n.sy * dpr - size / 2, size, size);
}

const labels = new Map();
let age = 0;
/**
 * Etiqueta con su contorno, pintada una sola vez. Devuelve la imagen y su ancho en píxeles de la página.
 * Con `hurry` no pinta ninguna nueva: devuelve la que haya, aunque tenga la letra o la resolución anterior, o null.
 */
export function labelImage(text, size, weight, color, dpr, hurry) {
  const key = `${text}|${size}|${weight}|${color}`;
  let l = labels.get(key);
  if (!labelIsFresh(l, dpr)) {
    if (hurry) return l || null;
    if (labels.size > 600) labels.clear();
    const font = `${weight} ${size}px "${theme.font}", ui-sans-serif, system-ui, sans-serif`;
    const [image, ctx] = canvas(1, 1);
    ctx.font = font;
    const width = ctx.measureText(text).width;
    image.width = Math.ceil((width + 6) * dpr);
    image.height = Math.ceil((size * 1.35 + 5) * dpr);
    ctx.scale(dpr, dpr);
    ctx.font = font;
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.bg;
    ctx.strokeText(text, 3, 2);
    ctx.fillStyle = color;
    ctx.fillText(text, 3, 2);
    ctx.getImageData(0, 0, 1, 1);
    l = { image, width, age, dpr };
    labels.set(key, l);
  }
  return l;
}
/** Al llegar la letra propia hay que volver a pintarlas; mientras tanto valen las anteriores. */
export const renewLabels = () => age++;
export const labelIsFresh = (l, dpr) => l?.age === age && l.dpr === dpr;

/** Solo el degradado, sin estrellas. */
function paintNight(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
  for (const [at, color] of NIGHT) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w + 1, h + 1);
}

let sky = null;
/** Fondo ya pintado a ese tamaño, o null si aún no está: lo prepara prepareSky(). */
export const skyFor = (w, h, dpr) => (sky?.key === `${w}x${h}x${dpr}` ? sky.image : null);
/** El último fondo, del tamaño que sea: sirve mientras se prepara el nuevo. */
export const lastSky = () => sky?.image;

/** Pinta el fondo a trozos de pocos milisegundos para no bloquear la página. */
export async function prepareSky(w, h, dpr) {
  const [image, ctx] = canvas(Math.round(w * dpr), Math.round(h * dpr), { alpha: false });
  let end = performance.now() + 5;
  const rest = async () => {
    ctx.getImageData(0, 0, 1, 1); // que se pinte ahora y no dentro de un fotograma
    if (performance.now() < end || document.hidden) return;
    await new Promise((done) => setTimeout(done));
    end = performance.now() + 5;
  };
  // Franjas de píxeles físicos enteros: si el corte cae a medio píxel, queda una línea oscura.
  const strip = Math.ceil(120_000 / image.width);
  for (let y = 0; y < image.height; y += strip) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, image.width, strip);
    ctx.clip();
    ctx.scale(dpr, dpr);
    paintNight(ctx, w, h);
    ctx.restore();
    await rest();
  }
  ctx.scale(dpr, dpr);
  let i = 0;
  for (const star of stars(w, h)) {
    ctx.globalAlpha = star.alpha;
    ctx.fillStyle = star.color;
    ctx.fillRect(star.x, star.y, star.size, star.size);
    if (++i % 60 === 0) await rest();
  }
  await rest();
  sky = { key: `${w}x${h}x${dpr}`, image };
}
