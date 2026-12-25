// Posiciones de los nodos. Todo en píxeles, con (0,0) en el centro de la zona visible.
// Sin DOM: cada función recibe los datos y devuelve un Map id → { x, y, z }.

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** Muelles y repulsión, en 2 o 3 dimensiones. Se calcula una vez y se guarda en unidades −1…1. */
export function forceUnit(nodes, links, dims) {
  const n = nodes.length;
  const flat = dims === 2;
  const p = new Float64Array(n * 3);
  const f = new Float64Array(n * 3);
  nodes.forEach((node, i) => {
    if (node.kind === 'me') return;
    const a = i * GOLDEN;
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = flat ? Math.sqrt(i / n) : Math.sqrt(1 - y * y);
    p.set(flat ? [Math.cos(a) * r, Math.sin(a) * r, 0] : [Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
  });
  const index = new Map(nodes.map((node, i) => [node.id, i * 3]));
  const from = Int32Array.from(links, (l) => index.get(l.a));
  const to = Int32Array.from(links, (l) => index.get(l.b));
  const length = Float64Array.from(links, (l) => (l.kind === 'me' ? 0.75 : 0.42));
  const push = flat ? 0.035 : 0.05;
  const end = n * 3;
  const steps = 260;
  for (let s = 0; s < steps; s++) {
    const heat = 0.09 * (1 - s / steps);
    f.fill(0);
    for (let i = 0; i < end; i += 3) {
      const x = p[i];
      const y = p[i + 1];
      const z = p[i + 2];
      let fx = 0;
      let fy = 0;
      let fz = 0;
      for (let j = i + 3; j < end; j += 3) {
        const dx = x - p[j];
        const dy = y - p[j + 1];
        const dz = z - p[j + 2];
        const w = push / (dx * dx + dy * dy + dz * dz + 1e-4);
        fx += dx * w;
        fy += dy * w;
        fz += dz * w;
        f[j] -= dx * w;
        f[j + 1] -= dy * w;
        f[j + 2] -= dz * w;
      }
      f[i] += fx;
      f[i + 1] += fy;
      f[i + 2] += fz;
    }
    for (let l = 0; l < from.length; l++) {
      const a = from[l];
      const b = to[l];
      const dx = p[b] - p[a];
      const dy = p[b + 1] - p[a + 1];
      const dz = p[b + 2] - p[a + 2];
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-3;
      const w = (0.35 * (dist - length[l])) / dist;
      f[a] += dx * w;
      f[a + 1] += dy * w;
      f[a + 2] += dz * w;
      f[b] -= dx * w;
      f[b + 1] -= dy * w;
      f[b + 2] -= dz * w;
    }
    for (let i = 0; i < end; i += 3) {
      if (nodes[i / 3].kind === 'me') continue;
      const len = Math.sqrt(f[i] * f[i] + f[i + 1] * f[i + 1] + f[i + 2] * f[i + 2]) || 1;
      const step = (Math.min(len, 1) * heat) / len;
      for (let k = i; k < i + 3; k++) p[k] += f[k] * step - p[k] * 0.004;
    }
  }
  const at = nodes.map((_, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
  if (flat) {
    const mx = Math.max(1e-6, ...at.map((v) => Math.abs(v[0])));
    const my = Math.max(1e-6, ...at.map((v) => Math.abs(v[1])));
    return new Map(nodes.map((node, i) => [node.id, [at[i][0] / mx, at[i][1] / my, 0]]));
  }
  // Se acercan un poco los más alejados para aprovechar mejor el espacio.
  const all = Math.max(1e-6, ...at.map((v) => Math.hypot(...v)));
  return new Map(nodes.map((node, i) => {
    const k = Math.pow(Math.hypot(...at[i]) / all || 1, -0.3) / all;
    return [node.id, at[i].map((v) => v * k)];
  }));
}

export function layout3d(unit, box) {
  const r = Math.min(box.w, box.h) * 0.47;
  const wide = Math.min(1.6, Math.max(1, box.w / box.h));
  const tall = Math.min(1.5, Math.max(1, box.h / box.w));
  return new Map([...unit].map(([id, [x, y, z]]) => [id, { x: x * r * wide, y: y * r * tall, z: z * r * wide }]));
}

export function layoutFlat(unit, box) {
  const map = new Map([...unit].map(([id, [x, y]]) => [id, { x: x * box.w * 0.44, y: y * box.h * 0.44, z: 0 }]));
  relax([...map.values()], box, 74, 34);
  return map;
}

/** Anillos: en el centro `focus` (o tú), después sus vecinos y así sucesivamente. */
export function layoutRadial(nodes, links, box, focus = 'me') {
  const next = new Map(nodes.map((n) => [n.id, []]));
  for (const l of links) {
    if (l.kind === 'me' && focus !== 'me') continue;
    next.get(l.a).push(l.b);
    next.get(l.b).push(l.a);
  }
  const level = new Map([[focus, 0]]);
  const queue = [focus];
  for (const id of queue) {
    for (const o of next.get(id) || []) {
      if (!level.has(o)) {
        level.set(o, level.get(id) + 1);
        queue.push(o);
      }
    }
  }
  const last = Math.max(...level.values());
  const rings = [];
  for (const n of nodes) {
    // Lo que no conecta con el centro va al anillo exterior.
    const l = level.has(n.id) ? Math.min(level.get(n.id), 3) : Math.min(last + 1, 3);
    (rings[l] ||= []).push(n.id);
  }
  const used = rings.map((r, i) => (r ? i : -1)).filter((i) => i > 0);
  const pos = new Map([[focus, { x: 0, y: 0, z: 0, a: 0 }]]);
  used.forEach((l, k) => {
    const t = (k + 1) / used.length;
    const radius = used.length === 1 ? 0.8 : 0.5 + 0.5 * ((t - 1 / used.length) / (1 - 1 / used.length));
    const ids = rings[l].map((id, i) => {
      const inner = (next.get(id) || []).filter((o) => pos.has(o) && o !== focus);
      if (!inner.length) return { id, a: k === 0 ? (i / rings[l].length) * Math.PI * 2 : hash(id) * Math.PI * 2 };
      const x = inner.reduce((s, o) => s + Math.cos(pos.get(o).a), 0);
      const y = inner.reduce((s, o) => s + Math.sin(pos.get(o).a), 0);
      return { id, a: (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2) };
    });
    ids.sort((a, b) => a.a - b.a);
    const step = (Math.PI * 2) / ids.length;
    const shift = ids.reduce((s, o, i) => s + (o.a - i * step), 0) / ids.length;
    ids.forEach((o, i) => {
      const a = i * step + shift;
      pos.set(o.id, { x: Math.cos(a) * box.w * 0.44 * radius, y: Math.sin(a) * box.h * 0.44 * radius, z: 0, a });
    });
  });
  pos.get(focus).fixed = true;
  relax([...pos.values()], box, 88, 32);
  return pos;
}

/** Separa rectángulos (nodo + etiqueta) que se pisan, sin salirse de la caja. */
function relax(items, box, w, h, blocked = null) {
  for (let it = 0; it < 160; it++) {
    let moved = false;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const dx = b.x - a.x || 0.01;
        const dy = b.y - a.y || 0.01;
        const ox = (a.w || w) / 2 + (b.w || w) / 2 - Math.abs(dx);
        const oy = (a.h || h) / 2 + (b.h || h) / 2 - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        const wa = a.fixed ? 0 : b.fixed ? 1 : 0.5;
        const wb = b.fixed ? 0 : a.fixed ? 1 : 0.5;
        if (ox < oy) {
          a.x -= Math.sign(dx) * ox * wa;
          b.x += Math.sign(dx) * ox * wb;
        } else {
          a.y -= Math.sign(dy) * oy * wa;
          b.y += Math.sign(dy) * oy * wb;
        }
      }
    }
    for (const p of items) {
      if (p.fixed) continue;
      if (blocked) blocked(p);
      const mx = Math.max(0, box.w / 2 - (p.w || w) / 2);
      const my = Math.max(0, box.h / 2 - (p.h || h) / 2);
      p.x = Math.max(-mx, Math.min(mx, p.x));
      p.y = Math.max(-my, Math.min(my, p.y));
    }
    if (!moved) break;
  }
}

/**
 * Coincidencias: quien lo cumple todo, al centro; cada tecnología es un foco y los
 * parciales rodean al suyo (o quedan entre los suyos), siempre fuera de la zona central.
 * @returns {{pos: Map, zone: {x: number, y: number, rx: number, ry: number} | null}}
 */
export function layoutMatch(result, wanted, box) {
  const pos = new Map();
  const cell = box.w < 520 ? { w: 78, h: 36 } : { w: 104, h: 40 };
  const items = [];
  const put = (id, x, y, o = {}) => {
    const p = { x, y, z: 0, ...cell, ...o };
    pos.set(id, p);
    items.push(p);
    return p;
  };
  const n = wanted.length;
  const portrait = box.w < box.h * 0.85;
  const ring = (count, i, inner) => {
    // Anillos concéntricos: 8, 14, 20…
    let k = 0;
    let cap = 8;
    let left = i;
    let remaining = count;
    while (left >= cap) {
      left -= cap;
      remaining -= cap;
      cap += 6;
      k++;
    }
    const a = (left / Math.min(cap, remaining)) * Math.PI * 2 + k * 0.3 - Math.PI / 2;
    return { a, r: inner * (1 + k * 0.62) };
  };

  if (n === 1) {
    put(`t:${wanted[0]}`, 0, 0, { fixed: true });
    const all = [...result.center, ...result.sides.flatMap((s) => s.items)];
    all.forEach((m, i) => {
      const { a, r } = ring(all.length, i, 0.24);
      put(m.project.id, Math.cos(a) * box.w * r, Math.sin(a) * box.h * r * 1.15);
    });
    relax(items, box, cell.w, cell.h);
    return { pos, zone: null };
  }

  // Zona central: rejilla compacta con los que lo cumplen todo.
  const c = result.center.length;
  const cols = Math.max(1, Math.min(portrait ? 2 : 3, Math.ceil(Math.sqrt(c / 1.6))));
  const rows = Math.ceil(c / cols);
  const zone = {
    x: 0,
    y: 0,
    rx: Math.min(box.w * (portrait ? 0.4 : 0.22), (Math.max(cols, 1) * cell.w) / 2 + 34),
    ry: Math.min(box.h * 0.34, (Math.max(rows, 1) * cell.h * 1.2) / 2 + 34),
  };
  result.center.forEach((m, i) => {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, c - row * cols);
    put(m.project.id, ((i % cols) - (inRow - 1) / 2) * cell.w, (row - (rows - 1) / 2) * cell.h * 1.2, { fixed: true });
  });

  const start = n === 2 ? (portrait ? -Math.PI / 2 : Math.PI) : -Math.PI / 2;
  const far = n === 2 ? 0.33 : n < 5 ? 0.35 : 0.44;
  const hub = new Map(
    wanted.map((t, i) => {
      const a = start + (i / n) * Math.PI * 2;
      return [t, { a, x: Math.cos(a) * box.w * far, y: Math.sin(a) * box.h * far }];
    }),
  );
  for (const [t, h] of hub) put(`t:${t}`, h.x, h.y, { fixed: true });

  for (const side of result.sides) {
    const hs = side.techs.map((t) => hub.get(t));
    let x = hs.reduce((s, h) => s + h.x, 0) / hs.length;
    let y = hs.reduce((s, h) => s + h.y, 0) / hs.length;
    if (hs.length > 1 && Math.hypot(x / box.w, y / box.h) < 0.1) {
      // Focos opuestos: su punto medio es el centro, así que se apartan en perpendicular.
      const a = hs[0].a + Math.PI / 2;
      x = Math.cos(a) * box.w * 0.27;
      y = Math.sin(a) * box.h * 0.3;
    }
    side.items.forEach((m, i) => {
      const { a, r } = ring(side.items.length, i, hs.length === 1 ? 0.15 : 0.05);
      put(m.project.id, x + Math.cos(a) * box.w * r * (portrait ? 1.6 : 0.8), y + Math.sin(a) * box.h * r * (portrait ? 0.8 : 1.5));
    });
  }

  relax(items, box, cell.w, cell.h, (p) => {
    const rx = zone.rx + p.w / 2;
    const ry = zone.ry + p.h / 2;
    const d = Math.hypot(p.x / rx, p.y / ry);
    if (d >= 1) return;
    if (d < 1e-3) p.x = rx;
    else {
      p.x /= d;
      p.y /= d;
    }
  });
  return { pos, zone };
}
