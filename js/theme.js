// Aspecto del grafo: cielo nocturno, con los proyectos como estrellas.
// Lo costoso (fondo y halos) se pinta una vez y después solo se copia, que a la CPU le cuesta poco.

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
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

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
    const rgb = channels(color).map((v) => Math.round(v + (255 - v) * 0.12)).join(',');
    const g = ctx.createRadialGradient(HALO / 2, HALO / 2, 0, HALO / 2, HALO / 2, HALO / 2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.12, '#ffffff');
    for (const [at, alpha] of [[0.2, 0.95], [0.34, 0.34], [0.6, 0.09], [1, 0]]) g.addColorStop(at, `rgba(${rgb},${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, HALO, HALO);
    halos.set(color, c);
  }
  return halos.get(color);
}

/** Pinta un nodo ya proyectado (sx, sy) con radio r. */
export function paintNode(ctx, n, r) {
  if (n.hollow) {
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(n.sx, n.sy, r, 0, TAU);
    ctx.stroke();
    return;
  }
  const d = r * (n.kind === 'tech' && !n.hub ? 5.2 : 8.4);
  ctx.drawImage(halo(n.color), n.sx - d / 2, n.sy - d / 2, d, d);
}

function paintSky(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
  g.addColorStop(0, '#0b1230');
  g.addColorStop(0.55, '#080d22');
  g.addColorStop(1, '#0d0c22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Azar con semilla: el cielo es siempre el mismo.
  let seed = 7;
  const random = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5) | 0;
    return (seed >>> 0) / 4294967296;
  };
  for (let i = 0; i < (w * h) / 1600; i++) {
    // Dos de cada tres estrellas se juntan en una franja diagonal, como la Vía Láctea.
    const t = random();
    const spread = (random() + random() + random() - 1.5) * h * (i % 3 ? 0.42 : 1.2);
    const bright = random() ** 6;
    ctx.globalAlpha = 0.18 + bright * 0.75;
    ctx.fillStyle = random() > 0.8 ? '#ffdcae' : '#c9d6ff';
    const size = 0.6 + bright * 1.3;
    ctx.fillRect(t * w, h * 0.8 - t * h * 0.6 + spread, size, size);
  }
}

let sky = null;
/** Fondo ya pintado al tamaño del lienzo; solo se rehace si cambia. */
export function backdrop(w, h, dpr) {
  const key = `${w}x${h}x${dpr}`;
  if (sky?.key !== key) {
    const [image, ctx] = canvas(Math.round(w * dpr), Math.round(h * dpr), { alpha: false });
    ctx.scale(dpr, dpr);
    paintSky(ctx, w, h);
    sky = { key, image };
  }
  return sky.image;
}
