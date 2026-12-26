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

// Halos ya reducidos a su tamaño final en píxeles físicos: copiarlos así cuesta un tercio que escalarlos.
const sized = new Map();
function haloAt(color, size, hurry) {
  const key = `${color}${size}`;
  let c = sized.get(key);
  if (!c) {
    if (hurry) return null;
    if (sized.size > 500) sized.clear();
    let ctx;
    [c, ctx] = canvas(size, size);
    ctx.drawImage(halo(color), 0, 0, size, size);
    sized.set(key, c);
  }
  return c;
}

/** Pinta un nodo ya proyectado (sx, sy) con radio r. El lienzo está en píxeles físicos. */
export function paintNode(ctx, n, r, dpr, hurry) {
  if (n.hollow) {
    ctx.strokeStyle = n.color;
    ctx.lineWidth = 1.4 * dpr;
    ctx.beginPath();
    ctx.arc(n.sx * dpr, n.sy * dpr, r * dpr, 0, TAU);
    ctx.stroke();
    return;
  }
  // Tamaños en escalones del 25 %: con más, el primer zoom tenía que crear muchos halos a la vez y daba tirones.
  const d = Math.round(1.25 ** Math.round(Math.log(Math.max(2, r * dpr * (n.kind === 'tech' && !n.hub ? 5.2 : 8.4))) / Math.log(1.25)));
  const x = Math.round(n.sx * dpr - d / 2);
  const y = Math.round(n.sy * dpr - d / 2);
  // Con prisa se escala el original sobre la marcha y el exacto se prepara en otro fotograma.
  const exact = haloAt(n.color, d, hurry);
  if (exact) ctx.drawImage(exact, x, y);
  else ctx.drawImage(halo(n.color), x, y, d, d);
}

const labels = new Map();
let age = 0;
/**
 * Etiqueta con su contorno, pintada una sola vez. Devuelve la imagen y su ancho en píxeles de la página.
 * Con `hurry` no pinta ninguna nueva: devuelve la que haya, aunque tenga la letra anterior, o null.
 */
export function labelImage(text, size, weight, color, dpr, hurry) {
  const key = `${text}|${size}|${weight}|${color}|${dpr}`;
  let l = labels.get(key);
  if (l?.age !== age) {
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
    l = { image, width, age };
    labels.set(key, l);
  }
  return l;
}
/** Al llegar la letra propia hay que volver a pintarlas; mientras tanto valen las anteriores. */
export const renewLabels = () => age++;
export const labelIsFresh = (l) => l?.age === age;

/** Solo el degradado, sin estrellas. */
export function paintNight(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
  g.addColorStop(0, '#0b1230');
  g.addColorStop(0.55, '#080d22');
  g.addColorStop(1, '#0d0c22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

let sky = null;
/** Fondo ya pintado a ese tamaño, o null si aún no está: lo prepara prepareSky(). */
export const skyFor = (w, h, dpr) => (sky?.key === `${w}x${h}x${dpr}` ? sky.image : null);

/** Pinta el fondo a trozos de pocos milisegundos para no bloquear la página. */
export async function prepareSky(w, h, dpr) {
  const [image, ctx] = canvas(Math.round(w * dpr), Math.round(h * dpr), { alpha: false });
  const pause = () => new Promise((done) => setTimeout(done));
  ctx.scale(dpr, dpr);
  const strip = Math.max(40, Math.round(120_000 / w));
  for (let y = 0; y < h; y += strip) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, w, strip);
    ctx.clip();
    paintNight(ctx, w, h);
    ctx.restore();
    ctx.getImageData(0, 0, 1, 1); // que se pinte ahora y no dentro de un fotograma
    await pause();
  }

  // Azar con semilla: el cielo es siempre el mismo.
  let seed = 7;
  const random = () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x6d2b79f5) | 0;
    return (seed >>> 0) / 4294967296;
  };
  const total = (w * h) / 1600;
  for (let i = 0; i < total; ) {
    for (const end = i + 60; i < end && i < total; i++) {
      // Dos de cada tres estrellas se juntan en una franja diagonal, como la Vía Láctea.
      const t = random();
      const spread = (random() + random() + random() - 1.5) * h * (i % 3 ? 0.42 : 1.2);
      const bright = random() ** 6;
      ctx.globalAlpha = 0.18 + bright * 0.75;
      ctx.fillStyle = random() > 0.8 ? '#ffdcae' : '#c9d6ff';
      const size = 0.6 + bright * 1.3;
      ctx.fillRect(t * w, h * 0.8 - t * h * 0.6 + spread, size, size);
    }
    ctx.getImageData(0, 0, 1, 1);
    await pause();
  }
  sky = { key: `${w}x${h}x${dpr}`, image };
}
