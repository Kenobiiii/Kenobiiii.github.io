// Estrellas del fondo. Azar con semilla: el cielo es siempre el mismo, en el primer dibujo y en el lienzo.
export const NIGHT = [[0, '#0b1230'], [0.55, '#080d22'], [1, '#0d0c22']];

export function* stars(w, h) {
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
    yield { x: t * w, y: h * 0.8 - t * h * 0.6 + spread, size: 0.6 + bright * 1.3, alpha: 0.18 + bright * 0.75, color: random() > 0.8 ? '#ffdcae' : '#c9d6ff' };
  }
}
