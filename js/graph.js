// Dibuja el grafo solo con CPU: Canvas 2D, perspectiva calculada a mano y sin WebGL.
// Solo se repinta cuando algo cambia; con la pestaña oculta el navegador pausa el bucle.

import { START, freeBox, projector } from './core/camera.js';
import { labelImage, labelIsFresh, lastSky, paintNode, prepareSky, renewLabels, skyFor, theme, whenHalosReady } from './theme.js';

// Niveles de detalle: el grafo baja de nivel hasta que cada fotograma cabe en su tiempo.
// lite 1: al moverse solo van las etiquetas de proyectos. lite 2: ninguna. Al parar se completan.
// lite 3: además, fondo liso y todas las líneas de proyecto a tecnología con la misma opacidad.
const LEVELS = [{ q: 1, lite: 0 }, { q: 0.83, lite: 0 }, { q: 0.7, lite: 0 }, { q: 0.6, lite: 1 }, { q: 0.5, lite: 2 }, { q: 0.5, lite: 3 }];
const BUDGET = 13; // ms por fotograma; deja margen hasta 20
const FONT = `"${theme.font}", ui-sans-serif, system-ui, sans-serif`;
const TAU = Math.PI * 2;

/** Texto, tamaño, grosor y color de la etiqueta de un nodo. */
function labelStyle(n, active) {
  if (n.text) return [n.label, n.text[0], n.text[1], theme[n.text[2]]];
  return active || n.kind !== 'tech' ? [n.label, 12, 600, theme.ink] : [n.label, 11, 500, theme.soft];
}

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
    this.cam = { ...START };
    this.solid = true; // true = 3D, false = plano
    this.depth = 1; // 1 = perspectiva completa, 0 = plano (se anima entre ambos)
    this.auto = false;
    this.curved = false; // líneas en curva, en la vista de coincidencias
    this.bend = 0;
    this.selected = null;
    this.hover = null;
    this.frames = 0;
    this.level = 0;
    this.wait = 3000; // ms sin volver a subir de nivel; crece cada vez que hay que bajar
    this.retry = 0;
    this.bad = 0;
    this.good = 0;
    this.costs = [];
    this.cover = document.getElementById('first'); // el dibujo de prelude.js, si lo hay
    this.last = 0;
    whenHalosReady(() => this.touch());
    this.#listen();
    this.resize();
  }

  /** La letra propia llega después: se vuelve a medir y pintar. */
  loadFont() {
    document.fonts.load(`600 12px ${FONT}`).then(() => {
      renewLabels();
      this.font = true;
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
    return freeBox(this.w, this.h, this.inset);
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
        return [n.id, { x: 0, y: 0, z: 0, a: 0, tx: 0, ty: 0, tz: 0, ta: 1, side: 0, lean: 0, ...(o && { x: o.x, y: o.y, z: o.z, a: o.a, tx: o.tx, ty: o.ty, tz: o.tz, ta: o.ta, side: o.side, lean: o.lean, shown: o.shown, ink: o.ink }), ...n }];
      }),
    );
    this.links = links.filter((l) => this.nodes.has(l.a) && this.nodes.has(l.b));
    this.touch();
  }

  setLinks(links) {
    this.links = links.filter((l) => this.nodes.has(l.a) && this.nodes.has(l.b));
  }

  /** Mueve los nodos a `pos` y fija su opacidad con `look(node)` → { a, label, side, text }. side: nombre a la izquierda (-1), debajo (0) o a la derecha (1). */
  arrange(pos, { solid, curved = false, look }) {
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
      n.side = l.side || 0;
      n.text = l.text;
      if (n.kind === 'head') n.lean = n.side;
    }
    this.solid = solid;
    this.curved = curved;
    // La primera vez aparece ya colocado: así se ve antes.
    if (this.reduced || !this.placed) this.#settle();
    this.placed = this.nodes.size > 1;
    this.touch();
  }

  fit() {
    Object.assign(this.cam, { zoom: 1, x: 0, y: 0 });
    if (this.solid) Object.assign(this.cam, { yaw: START.yaw, pitch: START.pitch });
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

  /** Ya se ve el grafo: ni está arrancando ni tapado por el primer dibujo. */
  get live() {
    return !this.cover && this.frames > 0;
  }

  /** Cede el siguiente fotograma a los paneles: recolocarlos y dibujar a la vez no cabe en 20 ms. */
  rest() {
    this.resting = this.live;
  }

  /** Con un diálogo delante no hace falta girar: el equipo queda libre para lo que se hace en él. */
  hold(on) {
    this.held = on;
    this.touch();
  }

  touch() {
    this.dirty = true;
    this.#wake();
  }

  #cx = () => this.inset.l + (this.w - this.inset.l - this.inset.r) / 2;
  #cy = () => this.inset.t + (this.h - this.inset.t - this.inset.b) / 2;

  #settle() {
    for (const n of this.nodes.values()) Object.assign(n, { x: n.tx, y: n.ty, z: n.tz, a: n.ta, lean: n.side });
    this.bend = this.curved ? 1 : 0;
    this.depth = this.solid ? 1 : 0;
  }

  #wake() {
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.#frame(t));
  }

  /** Píxeles físicos por píxel de la página. En pantallas enormes se baja: a la CPU le cuesta cada uno. */
  #scale(level = this.level) {
    const full = Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(4_000_000 / (this.w * this.h))));
    return Math.max(0.7, full * LEVELS[level].q);
  }

  /** Prepara el fondo a trozos y, al terminar, cambia a esa resolución y dibuja. */
  async #prepare() {
    if (this.preparing) return;
    this.preparing = true;
    await prepareSky(this.w, this.h, this.#scale());
    this.preparing = false;
    if (this.dpr !== this.#scale()) this.resize();
    else this.touch();
  }

  #setLevel(level) {
    this.level = level;
    this.costs = [];
    this.onLevel?.(LEVELS[level].lite > 0);
    this.#prepare();
  }

  /**
   * Mide fotogramas enteros, de siete en siete. Baja de nivel si van justos y vuelve a subir si sobra tiempo.
   * Durante el arranque el navegador está ocupado con más cosas: ahí hacen falta dos medidas malas seguidas.
   */
  #watch(cost) {
    if (this.preparing) return;
    this.costs.push(cost);
    // Un equipo rápido no necesita más prueba: cuanto antes se mueva, mejor.
    if (this.cover && this.costs.length === 3 && Math.max(...this.costs) < BUDGET * 0.8) this.passed = true;
    if (this.costs.length < 7) return;
    const middle = this.costs.sort((a, b) => a - b)[3];
    this.costs = [];
    const last = LEVELS.length - 1;
    if (middle > BUDGET && this.level < last) {
      this.good = 0;
      if (this.cover && middle < BUDGET * 2.5 && ++this.bad < 2) return;
      this.bad = 0;
      // Cada bajada, salvo las del arranque, alarga la espera para volver a subir: así no sube y baja sin parar.
      if (!this.cover) this.wait = Math.min(300_000, Math.max(15_000, this.wait * 3));
      this.retry = performance.now() + this.wait;
      return this.#setLevel(middle > BUDGET * 3 ? last : Math.min(last, this.level + (middle > BUDGET * 1.6 ? 2 : 1)));
    }
    this.bad = 0;
    this.passed = true;
    // Lo que costaría el nivel de arriba, si todo dependiera de los píxeles. Con más etiquetas, bastante más.
    const [now, next] = [LEVELS[this.level], LEVELS[this.level - 1]];
    const up = next && performance.now() > this.retry && middle * (this.#scale(this.level - 1) / this.#scale()) ** 2 * (next.lite < now.lite ? 1.25 : 1);
    this.good = up && up < BUDGET - 2 ? this.good + 1 : 0;
    if (this.good < 3) return;
    this.good = 0;
    this.#setLevel(this.level - 1);
  }

  /** Quita el primer dibujo. Hasta entonces el lienzo se prueba debajo, para que nadie vea los tirones del ajuste. */
  #reveal() {
    if (!this.cover || !this.frames) return;
    this.cover.remove();
    this.cover = null;
    this.touch();
  }

  #frame(t) {
    this.raf = 0;
    if (this.resting) {
      this.resting = false;
      return this.#wake();
    }
    // El primer dibujo espera al fondo; mientras tanto se ve el de prelude.js.
    if (!skyFor(this.w, this.h, this.dpr)) {
      this.#prepare();
      if (!this.frames) return;
    }
    const spinning = this.auto && !this.held && !this.cover && this.solid && !this.pointers?.size;
    // Girando solo, 30 fps bastan y gastan la mitad.
    if (spinning && !this.moving && !this.dirty && t - this.last < 30) return this.#wake();
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016);
    this.last = t;
    this.dirty = false;
    this.stale = false;
    this.fade = dt * 5;
    if (spinning) this.cam.yaw += dt * 0.16;

    const k = 1 - Math.exp(-dt * 7);
    let moving = false;
    for (const n of this.nodes.values()) {
      const dx = n.tx - n.x;
      const dy = n.ty - n.y;
      const dz = n.tz - n.z;
      const da = n.ta - n.a;
      const dl = n.side - n.lean;
      if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 0.3 || Math.abs(da) > 0.01 || Math.abs(dl) > 0.01) {
        moving = true;
        n.x += dx * k;
        n.y += dy * k;
        n.z += dz * k;
        n.a += da * k;
        n.lean += dl * k;
      } else Object.assign(n, { x: n.tx, y: n.ty, z: n.tz, a: n.ta, lean: n.side });
    }
    const dd = (this.solid ? 1 : 0) - this.depth;
    if (Math.abs(dd) > 0.004) {
      this.depth += dd * k;
      moving = true;
    } else this.depth = this.solid ? 1 : 0;
    const db = (this.curved ? 1 : 0) - this.bend;
    if (Math.abs(db) > 0.004) {
      this.bend += db * k;
      moving = true;
    } else this.bend = this.curved ? 1 : 0;
    this.moving = moving;

    const start = performance.now();
    this.#draw(start);
    if (this.nodes.size > 1) this.frames++;
    if (this.frames > (this.cover ? 3 : 8) && (this.cover || this.frames % 2 === 0)) {
      this.ctx.getImageData(0, 0, 1, 1); // obliga a terminar el dibujo, para medirlo entero
      this.#watch(performance.now() - start);
    }
    // Sale cuando va fluido y con todos los nombres en su letra. La prueba dura como mucho cuatro segundos.
    if (this.used || t > 4000 || (this.passed && !this.stale && (this.font || t > 1500))) this.#reveal();
    if (moving || spinning || this.dirty || (this.cover && !this.preparing)) this.#wake();
  }

  #draw(start) {
    const { ctx, w, h } = this;
    const project = projector(w, h, this.inset, this.cam, this.depth);
    const { dpr } = this;
    ctx.globalAlpha = 1;
    const sky = skyFor(w, h, dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const plain = LEVELS[this.level].lite === 3;
    if (plain) {
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    } else if (sky) ctx.drawImage(sky, 0, 0);
    else if (lastSky()) ctx.drawImage(lastSky(), 0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    for (const n of this.nodes.values()) project(n, n.x, n.y, n.z);

    const active = this.hover || this.selected;
    const near = new Set();
    if (active) for (const l of this.links) {
      if (l.a === active) near.add(l.b);
      if (l.b === active) near.add(l.a);
    }

    // Líneas: agrupadas por opacidad para hacer pocas llamadas a stroke().
    const buckets = new Map();
    for (const l of this.links) {
      if (plain && l.kind === 'me' && !active) continue;
      const a = this.nodes.get(l.a);
      const b = this.nodes.get(l.b);
      const on = l.a === active || l.b === active;
      let alpha = Math.min(a.a, b.a) * (l.kind === 'me' ? 0.22 : l.gold ? 0.8 : this.curved ? 0.5 : 0.42) * Math.min(1.3, ((a.s + b.s) / 2) ** 2);
      alpha *= 0.45 + 0.35 * dpr; // la línea mide un píxel físico: cuanto más fino, más opaca
      if (active) alpha = on ? Math.max(alpha, 0.85 * Math.min(a.a, b.a)) : alpha * 0.45;
      let level = Math.min(20, Math.round(alpha * 20));
      if (level < 1) continue;
      if (plain && !active && !this.curved) level = 8;
      const key = level + (l.dashed ? 100 : 0) + (l.gold ? 200 : 0);
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(a, b);
    }
    // Un píxel físico exacto: el navegador tiene un camino rápido y cuesta varias veces menos que 1,5 o 2.
    // Se dibuja en píxeles físicos: con una escala como 0,82 el redondeo daría 1,0000001 y se perdería.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = 1;
    for (const [key, list] of buckets) {
      ctx.globalAlpha = (key % 100) / 20;
      ctx.strokeStyle = key >= 200 ? theme.accent : theme.line;
      ctx.setLineDash(key % 200 >= 100 ? [4 * dpr, 4 * dpr] : []);
      ctx.beginPath();
      for (let i = 0; i < list.length; i += 2) {
        const [ax, ay, bx, by] = [list[i].sx * dpr, list[i].sy * dpr, list[i + 1].sx * dpr, list[i + 1].sy * dpr];
        ctx.moveTo(ax, ay);
        if (!this.bend) ctx.lineTo(bx, by);
        else {
          // Con bend = 0 los puntos de control caen en la recta: así la línea se curva poco a poco.
          const px = (bx - ax) * 0.45;
          const py = (by - ay) * 0.45 * (1 - this.bend);
          ctx.bezierCurveTo(ax + px, ay + py, bx - px, by - py, bx, by);
        }
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const order = [...this.nodes.values()].filter((n) => n.a > 0.02).sort((a, b) => a.s - b.s);
    for (const n of order) {
      const r = (n.pr = (n.hub ? 7 : n.r) * 1.08 * n.s * Math.sqrt(this.cam.zoom));
      if (n.kind === 'head') continue;
      const dim = active && n.id !== active && !near.has(n.id) ? 0.5 : 1;
      ctx.globalAlpha = Math.min(1, n.a * dim * Math.min(1, 0.45 + 0.55 * n.s));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      paintNode(ctx, n, r, dpr);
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
    this.#labels(order, active, near, start);
    ctx.globalAlpha = 1;
  }

  #labels(order, active, near, start) {
    const rank = (n) => (n.id === active ? 4 : near.has(n.id) ? 3 : n.hub || n.kind === 'me' || n.kind === 'head' ? 2.5 : n.kind === 'project' ? 2 : 1);
    const list = order
      .filter((n) => n.a > 0.3 && (n.showLabel || n.id === active || near.has(n.id)))
      .sort((a, b) => rank(b) - rank(a) || !!b.shown - !!a.shown || b.s - a.s); // a igualdad, sigue la que ya se veía
    this.pending = { list, i: 0, placed: [], active, near };
    clearTimeout(this.names);
    cancelAnimationFrame(this.namesFrame);
    const { lite } = LEVELS[this.level];
    if (!lite) return this.#write(performance.now() + 4, list.length);
    // En equipos lentos, las que falten se añaden al parar, unas pocas por fotograma.
    this.#write(start + BUDGET - 3, lite === 1 ? list.findIndex((n) => rank(n) < 2) : active ? 1 : 0, true);
    const more = () => {
      if (!this.#write(performance.now() + 7, list.length, true)) this.namesFrame = requestAnimationFrame(more);
    };
    this.names = setTimeout(() => (this.namesFrame = requestAnimationFrame(more)), 140);
  }

  /** Escribe etiquetas hasta la número `end`. Con `strict` para al agotar el tiempo; devuelve si ha terminado. */
  #write(deadline, end, strict) {
    const { ctx, dpr, pending } = this;
    const { list, placed, active, near } = pending;
    if (end < 0) end = list.length;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (; pending.i < end; pending.i++) {
      if (strict && performance.now() > deadline) return false;
      const n = list[pending.i];
      const style = labelStyle(n, n.id === active);
      const size = style[1];
      // Preparar una etiqueta cuesta: unas pocas por fotograma y las demás en los siguientes.
      const label = labelImage(...style, dpr, performance.now() > deadline);
      if (!labelIsFresh(label, dpr)) this.dirty = this.stale = true;
      if (!label) continue;
      const { image, width } = label;
      // Debajo del punto o, en la vista de coincidencias, a un lado.
      const lean = Math.abs(n.lean);
      const x = n.sx + n.lean * (width / 2 + (n.hub ? 16 : 13));
      const y = (n.sy + n.pr + 5) * (1 - lean) + (n.sy - size * 0.44) * lean;
      const b = (n.area = [x - width / 2 - 2, y - 1, x + width / 2 + 2, y + size + 1]);
      // Si no cabe sin pisar a otra más importante, se va. Para volver necesita algo más de hueco: así no parpadea.
      const gap = n.shown === false ? 4 : 0;
      n.shown = n.id === active || !placed.some((p) => b[0] - gap < p[2] && b[2] + gap > p[0] && b[1] - gap < p[3] && b[3] + gap > p[1]);
      if (n.shown) placed.push(b);
      // Aparecen y desaparecen poco a poco, salvo en equipos lentos.
      const to = n.shown ? 1 : 0;
      n.ink = strict || this.cover || n.ink === undefined ? to : n.ink + Math.max(-this.fade, Math.min(this.fade, to - n.ink));
      if (n.ink !== to) this.dirty = true;
      if (!n.ink) continue;
      const dim = active && n.id !== active && !near.has(n.id) ? 0.4 : 1;
      ctx.globalAlpha = n.ink * Math.min(1, n.a) * dim * Math.min(1, 0.35 + 0.65 * n.s);
      const k = dpr / label.dpr;
      const [lx, ly] = [Math.round((x - width / 2 - 3) * dpr), Math.round((y - 2) * dpr)];
      if (k === 1) ctx.drawImage(image, lx, ly);
      else ctx.drawImage(image, lx, ly, image.width * k, image.height * k);
    }
    return true;
  }

  #hit(px, py) {
    let best = null;
    let bd = Infinity;
    for (const n of this.nodes.values()) {
      if (n.ta < 0.3 || n.sx === undefined || n.kind === 'head') continue;
      const r = n.area;
      // En la lista también se puede pulsar el nombre.
      if (n.side && r && n.shown && px >= r[0] && px <= r[2] && py >= r[1] - 3 && py <= r[3] + 3) return n.id;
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
    // Si alguien toca algo o cambia el tamaño, el lienzo sale ya, sin terminar la prueba.
    if (this.cover) for (const type of ['pointerdown', 'wheel', 'keydown', 'resize']) addEventListener(type, () => {
      this.used = true;
      this.#reveal();
    }, { capture: true, passive: true, once: true });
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
