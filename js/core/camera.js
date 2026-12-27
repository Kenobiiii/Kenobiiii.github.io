// Cámara: pasa de la escena a la pantalla. La usan el grafo y el primer dibujo, para que coincidan.
const FOCAL = 2.6; // distancia de la cámara, en radios de la escena
export const START = { yaw: 0.4, pitch: 0.18, zoom: 1, x: 0, y: 0 };

/** Medidas de los paneles, las mismas que en style.css. Preguntárselas al navegador le obligaría a recolocar la página. */
export const panels = (w, h) => (w > 860 ? { left: w > 1100 ? 318 : 296, right: w > 1100 ? 340 : 310, bottom: 0 } : { left: 0, right: 0, bottom: Math.round(h * 0.44) });

/** Zona que no tapan los paneles. */
export function freeBox(w, h, inset) {
  const m = w < 720 ? 14 : 36;
  return { w: Math.max(200, w - inset.l - inset.r - m * 2), h: Math.max(200, h - inset.t - inset.b - m * 2) };
}

/** depth: 1 = perspectiva completa, 0 = plano. */
export function projector(w, h, inset, { yaw, pitch, zoom, x, y }, depth) {
  const box = freeBox(w, h, inset);
  const cyaw = Math.cos(yaw * depth);
  const syaw = Math.sin(yaw * depth);
  const cp = Math.cos(pitch * depth);
  const sp = Math.sin(pitch * depth);
  const R = Math.min(box.w, box.h) * 0.5;
  const ox = inset.l + (w - inset.l - inset.r) / 2 + x;
  const oy = inset.t + (h - inset.t - inset.b) / 2 + y;
  return (n, px, py, pz) => {
    const x1 = px * cyaw + pz * syaw;
    const z1 = pz * cyaw - px * syaw;
    const z2 = z1 * cp + py * sp;
    n.s = FOCAL / Math.max(0.4, FOCAL + (z2 / R) * depth);
    n.sx = ox + x1 * n.s * zoom;
    n.sy = oy + (py * cp - z1 * sp) * n.s * zoom;
    return n;
  };
}
