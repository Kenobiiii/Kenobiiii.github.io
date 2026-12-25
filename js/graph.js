// Dibuja el grafo solo con CPU: Canvas 2D, perspectiva calculada a mano y sin WebGL.
// Solo se repinta cuando algo cambia; con la pestaña oculta el navegador pausa el bucle.

import { backdrop, labelImage, labelIsFresh, paintNight, paintNode, renewLabels, theme } from './theme.js';

const FOCAL = 2.6; // distancia de la cámara, en radios de la escena
const FONT = `"${theme.font}", ui-sans-serif, system-ui, sans-serif`;
const TAU = Math.PI * 2;

export class Graph {
  constructor(canvas, { onPick, onHover, reduced }) {
    this.canvas = canvas;
    // willReadFrequently pide al navegador un lienzo en memoria normal, pintado por la CPU.
    this.ctx = canvas.getContext('2d', { willReadFrequently: true, alpha: false });
    this.onPick = onPick;
    this.onHover = onHover;
    this.reduced = reduced;
    this.nodes = new Map();
    this.links = [];
    this.inset = { l: 0, r: 0, t: 0, b: 0 };
    this.cam = { yaw: 0.4, pitch: 0.18, zoom: 1, x: 0, y: 0 };
    this.solid = true; // true = 3D, false = plano
    this.depth = 1; // 1 = perspectiva completa, 0 = plano (se anima entre ambos)
    this.auto = false;
    this.zone = null;
    this.selected = null;
    this.hover = null;
    this.frames = 0;
    this.quality = 1;
    this.costs = [];
    this.last = 0;
    this.#listen();
    this.resize();
  }

  /** La letra propia llega después: se vuelve a medir y pintar. */
  loadFont() {
    document.fonts.load(`600 12px ${FONT}`).then(() => {
      renewLabels();
      this.touch();
    });
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.w = w;
    this.h = h;
    this.dpr = this.#scale();
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.touch();
  }

  /** Zona que no tapan los paneles. */
  get box() {
    const m = this.w < 720 ? 14 : 36;
    return {
      w: Math.max(200, this.w - this.inset.l - this.inset.r - m * 2),
      h: Math.max(200, this.h - this.inset.t - this.inset.b - m * 2),
    };
  }

  setInset(inset) {
    this.inset = inset;
    this.touch();
  }

  /** nodes: [{ id, kind, label, color, r }]. Conserva la posición de los que ya estaban. */
  setData(nodes, links) {
    const old = this.nodes;
    this.nodes = new Map(
      nodes.map((n) => {
        const o = old.get(n.id);
        return [n.id, { x: 0, y: 0, z: 0, a: 0, tx: 0, ty: 0, tz: 0, ta: 1, ...(o && { x: o.x, y: o.y, z: o.z, a: o.a, tx: o.tx, ty: o.ty, tz: o.tz, ta: o.ta }), ...n }];
      }),
    );
    this.links = links.filter((l) => this.nodes.has(l.a) && this.nodes.has(l.b));
    this.touch();
  }

  setLinks(links) {
    this.links = links.filter((l) => this.nodes.has(l.a) && this.nodes.has(l.b));
  }

  /** Mueve los nodos a `pos` y fija su opacidad con `look(node)` → { a, label, ring }. */
  arrange(pos, { solid, zone = null, look }) {
    for (const n of this.nodes.values()) {
      const p = pos.get(n.id);
      if (p) {
        n.tx = p.x;
        n.ty = p.y;
        n.tz = p.z || 0;
      }
      const l = look(n);
      n.ta = p ? l.a : Math.min(l.a, 0.1);
      n.showLabel = l.label;
      n.hollow = !!l.hollow;
      n.hub = !!l.hub;
    }
    this.solid = solid;
    this.zone = zone;
    // La primera vez aparece ya colocado: así se ve antes.
    if (this.reduced || !this.placed) this.#settle();
    if (!this.placed && this.nodes.size > 1) this.rush = true;
    this.placed = this.nodes.size > 1;
    this.touch();
  }

  fit() {
    Object.assign(this.cam, { zoom: 1, x: 0, y: 0 });
    if (this.solid) Object.assign(this.cam, { yaw: 0.4, pitch: 0.18 });
    this.touch();
  }

  zoomBy(k, px = this.#cx(), py = this.#cy()) {
    const z = Math.max(0.35, Math.min(6, this.cam.zoom * k));
    const f = z / this.cam.zoom;
    this.cam.x = (this.cam.x + this.#cx() - px) * f + px - this.#cx();
    this.cam.y = (this.cam.y + this.#cy() - py) * f + py - this.#cy();
    this.cam.zoom = z;
    this.touch();
  }

  setAuto(on) {
    this.auto = on;
    this.touch();
  }

  touch() {
    this.dirty = true;
    this.#wake();
  }

  #cx = () => this.inset.l + (this.w - this.inset.l - this.inset.r) / 2;
  #cy = () => this.inset.t + (this.h - this.inset.t - this.inset.b) / 2;

  #settle() {
    for (const n of this.nodes.values()) Object.assign(n, { x: n.tx, y: n.ty, z: n.tz, a: n.ta });
    this.depth = this.solid ? 1 : 0;
  }

  #wake() {
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.#frame(t));
  }

  /** Píxeles físicos por píxel de la página. En pantallas enormes se baja: a la CPU le cuesta cada uno. */
  #scale() {
    return Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(4_000_000 / (this.w * this.h)))) * this.quality;
  }

  /** Si el equipo va justo de forma sostenida, baja un poco la resolución, una sola vez. */
  #watch(start) {
    if (this.quality < 1) return;
    this.ctx.getImageData(0, 0, 1, 1); // obliga a terminar el dibujo, para medirlo entero
    this.costs.push(performance.now() - start);
    if (this.costs.length < 7) return;
    const cost = this.costs.sort((a, b) => a - b)[3];
    this.costs = [];
    if (cost < 13) return;
    this.quality = Math.max(0.7, Math.min(0.85, Math.sqrt(9 / cost)));
    // El fondo se prepara entre dos fotogramas para que el cambio no se note.
    setTimeout(() => {
      backdrop(this.w, this.h, this.#scale());
      setTimeout(() => this.resize());
    });
  }

  #frame(t) {
    this.raf = 0;
    const spinning = this.auto && this.solid && !this.pointers?.size;
    // Girando solo, 30 fps bastan y gastan la mitad.
    if (spinning && !this.moving && !this.dirty && t - this.last < 30) return this.#wake();
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016);
    this.last = t;
    this.dirty = false;
    if (spinning) this.cam.yaw += dt * 0.16;

    const k = 1 - Math.exp(-dt * 7);
    let moving = false;
    for (const n of this.nodes.values()) {
      const dx = n.tx - n.x;
      const dy = n.ty - n.y;
      const dz = n.tz - n.z;
      const da = n.ta - n.a;
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 0.3 || Math.abs(da) > 0.01) {
        moving = true;
        n.x += dx * k;
        n.y += dy * k;
        n.z += dz * k;
        n.a += da * k;
      } else Object.assign(n, { x: n.tx, y: n.ty, z: n.tz, a: n.ta });
    }
    const dd = (this.solid ? 1 : 0) - this.depth;
    if (Math.abs(dd) > 0.004) {
      this.depth += dd * k;
      moving = true;
    } else this.depth = this.solid ? 1 : 0;
    this.moving = moving;

    const start = performance.now();
    this.#draw();
    if (this.frames > 40 && this.frames % 2 === 0) this.#watch(start);
    if (this.rush) {
      // El primer fotograma sale sin etiquetas ni estrellas para que el grafo se vea cuanto antes.
      this.rush = false;
      setTimeout(() => {
        backdrop(this.w, this.h, this.dpr);
        this.stars = true;
        this.touch();
      }, 30);
    }
    this.frames++;
    if (moving || spinning || this.dirty) this.#wake();
  }

  #projector() {
    const { yaw, pitch, zoom, x, y } = this.cam;
    const d = this.depth;
    const cyaw = Math.cos(yaw * d);
    const syaw = Math.sin(yaw * d);
    const cp = Math.cos(pitch * d);
    const sp = Math.sin(pitch * d);
    const R = Math.min(this.box.w, this.box.h) * 0.5;
    const ox = this.#cx() + x;
    const oy = this.#cy() + y;
    return (px, py, pz) => {
      const x1 = px * cyaw + pz * syaw;
      const z1 = pz * cyaw - px * syaw;
      const y1 = py * cp - z1 * sp;
      const z2 = z1 * cp + py * sp;
      const s = FOCAL / Math.max(0.4, FOCAL + (z2 / R) * d);
      return { sx: ox + x1 * s * zoom, sy: oy + y1 * s * zoom, s };
    };
  }

  #draw() {
    const { ctx, w, h } = this;
    const project = this.#projector();
    const { dpr } = this;
    ctx.globalAlpha = 1;
    if (this.stars) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(backdrop(w, h, dpr), 0, 0);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!this.stars) paintNight(ctx, w, h);

    if (this.zone) {
      const { zoom } = this.cam;
      const o = project(0, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(${theme.accentRgb}, 0.06)`;
      ctx.strokeStyle = `rgba(${theme.accentRgb}, 0.5)`;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.ellipse(o.sx, o.sy, this.zone.rx * zoom, this.zone.ry * zoom, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      if (this.zone.label) {
        ctx.font = `500 12px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = theme.soft;
        ctx.fillText(this.zone.label, o.sx, o.sy);
      }
    }

    for (const n of this.nodes.values()) Object.assign(n, project(n.x, n.y, n.z));

    const active = this.hover || this.selected;
    const near = new Set();
    if (active) for (const l of this.links) {
      if (l.a === active) near.add(l.b);
      if (l.b === active) near.add(l.a);
    }

    // Líneas: agrupadas por opacidad para hacer pocas llamadas a stroke().
    const buckets = new Map();
    for (const l of this.links) {
      const a = this.nodes.get(l.a);
      const b = this.nodes.get(l.b);
      const on = l.a === active || l.b === active;
      let alpha = Math.min(a.a, b.a) * (l.kind === 'me' ? 0.22 : this.zone !== null || a.hub || b.hub ? 0.6 : 0.42) * Math.min(1.3, ((a.s + b.s) / 2) ** 2);
      alpha *= dpr > 1 ? 1.15 : 0.8;
      if (active) alpha = on ? Math.max(alpha, 0.85 * Math.min(a.a, b.a)) : alpha * 0.45;
      const level = Math.min(20, Math.round(alpha * 20));
      if (level < 1) continue;
      const key = level + (l.dashed ? 100 : 0);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(a, b);
    }
    ctx.strokeStyle = theme.line;
    // Un píxel físico exacto: el navegador tiene un camino rápido y cuesta varias veces menos que 1,5 o 2.
    // Se dibuja en píxeles físicos: con una escala como 0,82 el redondeo daría 1,0000001 y se perdería.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = 1;
    for (const [key, list] of buckets) {
      ctx.globalAlpha = (key % 100) / 20;
      ctx.setLineDash(key >= 100 ? [4 * dpr, 4 * dpr] : []);
      ctx.beginPath();
      for (let i = 0; i < list.length; i += 2) {
        ctx.moveTo(list[i].sx * dpr, list[i].sy * dpr);
        ctx.lineTo(list[i + 1].sx * dpr, list[i + 1].sy * dpr);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const order = [...this.nodes.values()].filter((n) => n.a > 0.02).sort((a, b) => a.s - b.s);
    const deadline = this.rush ? 0 : performance.now() + 1.5;
    for (const n of order) {
      const r = (n.pr = (n.hub ? 7 : n.r) * 1.08 * n.s * Math.sqrt(this.cam.zoom));
      const dim = active && n.id !== active && !near.has(n.id) ? 0.5 : 1;
      ctx.globalAlpha = Math.min(1, n.a * dim * Math.min(1, 0.45 + 0.55 * n.s));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      paintNode(ctx, n, r, dpr, performance.now() > deadline);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (n.id === this.selected || n.id === this.hover) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(n.sx, n.sy, r + 5, 0, TAU);
        ctx.stroke();
      }
    }
    if (!this.rush) this.#labels(order, active, near);
    ctx.globalAlpha = 1;
  }

  #labels(order, active, near) {
    const { ctx } = this;
    const rank = (n) => (n.id === active ? 4 : near.has(n.id) ? 3 : n.hub || n.kind === 'me' ? 2.5 : n.kind === 'project' ? 2 : 1);
    const list = order
      .filter((n) => n.a > 0.3 && (n.showLabel || n.id === active || near.has(n.id)))
      .sort((a, b) => rank(b) - rank(a) || b.s - a.s);
    const placed = [];
    const { dpr } = this;
    // Preparar una etiqueta cuesta: unas pocas por fotograma y las demás en los siguientes.
    const deadline = performance.now() + 4;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const n of list) {
      const strong = n.id === active || n.kind !== 'tech';
      const size = n.hub ? 15 : strong ? 12 : 11;
      const color = n.hub ? theme.accent : strong ? theme.ink : theme.soft;
      const label = labelImage(n.label, size, strong || n.hub ? 600 : 500, color, dpr, performance.now() > deadline);
      if (!labelIsFresh(label)) this.dirty = true;
      if (!label) continue;
      const { image, width } = label;
      const y = n.sy + n.pr + 5;
      const b = [n.sx - width / 2 - 2, y - 1, n.sx + width / 2 + 2, y + size + 1];
      // Si no cabe sin pisar a otra más importante, no se pinta.
      if (n.id !== active && placed.some((p) => b[0] < p[2] && b[2] > p[0] && b[1] < p[3] && b[3] > p[1])) continue;
      placed.push(b);
      const dim = active && n.id !== active && !near.has(n.id) ? 0.4 : 1;
      ctx.globalAlpha = Math.min(1, n.a) * dim * Math.min(1, 0.35 + 0.65 * n.s);
      ctx.drawImage(image, Math.round((n.sx - width / 2 - 3) * dpr), Math.round((y - 2) * dpr));
    }
  }

  #hit(px, py) {
    let best = null;
    let bd = Infinity;
    for (const n of this.nodes.values()) {
      if (n.ta < 0.3 || n.sx === undefined) continue;
      const d = Math.hypot(n.sx - px, n.sy - py) - (n.pr || n.r);
      if (d < 12 && d < bd) {
        bd = d;
        best = n.id;
      }
    }
    return best;
  }

  #listen() {
    const c = this.canvas;
    this.pointers = new Map();
    let moved = 0;
    let pinch = 0;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      if (this.pointers.size === 1) moved = 0;
      pinch = 0;
    });
    c.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) {
        const id = this.#hit(e.offsetX, e.offsetY);
        if (id !== this.hover) {
          this.hover = id;
          c.style.cursor = id ? 'pointer' : 'grab';
          this.onHover?.(id);
          this.touch();
        }
        return;
      }
      const dx = e.offsetX - p.x;
      const dy = e.offsetY - p.y;
      p.x = e.offsetX;
      p.y = e.offsetY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch) this.zoomBy(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
        pinch = d;
      } else if (this.solid && !(e.buttons & 2) && !e.shiftKey) {
        this.cam.yaw -= dx * 0.006;
        this.cam.pitch = Math.max(-1.4, Math.min(1.4, this.cam.pitch + dy * 0.006));
      } else {
        this.cam.x += dx;
        this.cam.y += dy;
      }
      this.touch();
    });
    const up = (e) => {
      if (!this.pointers.delete(e.pointerId)) return;
      if (e.type === 'pointerup' && e.button === 0 && moved < 6 && !this.pointers.size) this.onPick(this.#hit(e.offsetX, e.offsetY));
      this.touch();
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => {
      if (this.hover) {
        this.hover = null;
        this.touch();
      }
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0014)), e.offsetX, e.offsetY);
    }, { passive: false });
  }
}
