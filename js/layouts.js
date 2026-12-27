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
function relax(items, box, w, h) {
  for (let it = 0; it < 160; it++) {
    let moved = false;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const dx = b.x - a.x || 0.01;
        const dy = b.y - a.y || 0.01;
        const ox = w / 2 + w / 2 - Math.abs(dx);
        const oy = h / 2 + h / 2 - Math.abs(dy);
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
      const mx = Math.max(0, box.w / 2 - w / 2);
      const my = Math.max(0, box.h / 2 - h / 2);
      p.x = Math.max(-mx, Math.min(mx, p.x));
      p.y = Math.max(-my, Math.min(my, p.y));
    }
    if (!moved) break;
  }
}

/**
 * Ramas: las tecnologías pedidas a la izquierda y los proyectos en lista a la derecha, primero los que lo cumplen todo.
 * titles: { center, side(techs), some, more(n) }; labels: nombre de cada nodo, para reservar su ancho.
 * Si no caben todos, los títulos se juntan y los últimos proyectos se resumen en una línea.
 * @returns {{pos: Map, heads: {x: number, y: number, label: string, gold: boolean}[], size: {hub: number, row: number}}}
 */
export function layoutMatch(result, wanted, box, titles, labels) {
  const small = box.w < 520;
  const [least, most, headH] = small ? [19, 34, 32] : [22, 32, 38];
  const single = wanted.length === 1;
  const ids = (list) => list.map((m) => m.project.id);
  const center = { label: single ? '' : titles.center, gold: true, ids: ids(result.center) };
  const full = [center, ...result.sides.map((s) => ({ label: titles.side(s.techs), ids: ids(s.items) }))];
  const brief = [center, { label: titles.some, ids: result.sides.flatMap((s) => ids(s.items)) }].filter((g, i) => !i || g.ids.length);
  const heads = (groups) => groups.filter((g) => g.label).length * headH;
  const count = full.reduce((n, g) => n + g.ids.length, 0);

  // Ancho: nombre de la tecnología, curva y nombre del proyecto, todo centrado.
  const step = Math.min(small ? 130 : 200, (box.h * 0.8) / wanted.length);
  const size = { hub: Math.round(Math.max(11, Math.min(small ? 16 : 21, step * 0.6))), row: small ? 14 : 15 };
  const wide = (texts, px) => Math.max(0, ...texts.map((s) => s.length)) * px * 0.52 + 26;
  const name = (id) => labels.get(id) || '';
  const left = wide(wanted.map((id) => name(`t:${id}`)), size.hub);
  const titleWidth = (groups) => wide(groups.map((g) => g.label), 13);

  const fits = (groups) => heads(groups) + count * least <= box.h;
  const groups = fits(full) && titleWidth(full) <= box.w - left - 50 ? full : brief;
  let extra = 0;
  if (!fits(groups)) {
    let room = Math.max(1, Math.floor((box.h - heads(groups) - headH) / least));
    extra = Math.max(0, count - room);
    for (const g of groups) {
      g.ids = g.ids.slice(0, room);
      room -= g.ids.length;
    }
    groups.push({ label: titles.more(extra), ids: [] });
  }
  const shown = groups.filter((g) => g.ids.length || g.gold || (extra && g === groups.at(-1)));
  const row = Math.max(least, Math.min(most, (box.h - heads(shown)) / Math.max(1, count - extra)));

  const right = Math.max(wide(shown.flatMap((g) => g.ids).map(name), size.row), titleWidth(shown), small ? 0 : 150);
  const gap = Math.max(36, Math.min(350, box.w - left - right));
  const x = (left - right - gap) / 2;

  const pos = new Map();
  const titled = [];
  let y = -(heads(shown) + row * (count - extra)) / 2;
  for (const g of shown) {
    if (g.label) {
      titled.push({ x: x + gap, y: y + headH - 13, label: g.label, gold: !!g.gold && g.ids.length > 0 });
      y += headH;
    }
    for (const id of g.ids) {
      pos.set(id, { x: x + gap, y: y + row / 2, z: 0 });
      y += row;
    }
  }

  // Cada tecnología, a la altura media de sus proyectos: así se cruzan menos curvas.
  const sum = new Map(wanted.map((id) => [id, [0, 0]]));
  for (const m of [...result.center, ...result.sides.flatMap((s) => s.items)]) {
    const p = pos.get(m.project.id);
    if (p) for (const id of [...m.exact, ...m.near.map((n) => n.want)]) {
      const s = sum.get(id);
      s[0] += p.y;
      s[1]++;
    }
  }
  const mean = (id) => (sum.get(id)[1] ? sum.get(id)[0] / sum.get(id)[1] : Infinity);
  [...wanted].sort((a, b) => (mean(a) === mean(b) ? 0 : mean(a) - mean(b)))
    .forEach((id, i) => pos.set(`t:${id}`, { x, y: (i - (wanted.length - 1) / 2) * step, z: 0 }));
  return { pos, heads: titled, size };
}
