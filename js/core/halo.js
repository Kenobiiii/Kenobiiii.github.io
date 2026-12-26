// Degradado de los halos: [posición, color, opacidad]. Igual en el primer dibujo y en el lienzo.
export function haloStops(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).map((v) => Math.round(v + (255 - v) * 0.12)).join(',');
  return [[0, '255,255,255', 1], [0.12, '255,255,255', 1], [0.2, rgb, 0.95], [0.34, rgb, 0.34], [0.6, rgb, 0.09], [1, rgb, 0]];
}
