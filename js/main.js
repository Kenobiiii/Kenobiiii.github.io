import { config } from '../config.js';
import { panels } from './core/camera.js';
import { byId, techName } from './core/catalog.js';
import { arrange, related } from './core/match.js';
import { withOverrides } from './core/overrides.js';
import { look } from './core/looks.js';
import { countTechs, structure } from './core/structure.js';
import { Graph } from './graph.js';
import { date, lang, setLang, t } from './i18n.js';
import { forceUnit, layout3d, layoutFlat, layoutMatch, layoutRadial } from './layouts.js';
import { el, groupName, renderCats, renderList, renderProject, renderResults } from './ui.js';

const $ = (id) => document.getElementById(id);

const state = {
  projects: [],
  counts: new Map(),
  wanted: [],
  mode: 'filter', // 'filter' | 'offer' | 'cv'
  named: [], // proyectos que cita el CV
  view: '3d', // '3d' | 'radial' | 'flat' | 'match'
  free: '3d', // vista a la que se vuelve al quitar los filtros
  selected: null,
  panel: null, // null | 'list' | 'results' | 'project'
  status: ['st_loading'],
};
let unit = {};
let result = null;
let openCat = 'lang';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 860px)');
const graph = new Graph($('graph'), { onPick: pick, reduced });
graph.loadFont();
// En un equipo muy lento el grafo no gira solo; se puede activar igualmente.
let stopped = false;
graph.onLevel = (lite) => {
  if (lite ? !graph.auto : !stopped) return;
  toggleAuto();
  stopped = lite;
};
globalThis.__graph = graph; // para medir desde la consola
let offerDialog = null;
const loadOffer = () =>
  (offerDialog ||= import('./offer.js').then(({ setupOffer }) =>
    setupOffer({
      onApply: (ids, named) => setWanted(ids, named.length ? 'cv' : 'offer', { named }),
      projects: () => state.projects,
      has: (id) => state.counts.has(id),
      t,
      name: (id) => techName(id, lang),
    }),
  ).catch((e) => {
    offerDialog = null; // sin red: se vuelve a intentar en el siguiente clic
    throw e;
  }));
const openOffer = () =>
  loadOffer().then((o) => {
    graph.hold(true);
    o.open();
  });
$('offer').addEventListener('close', () => graph.hold(false));

// ---------- datos ----------

async function loadIndex() {
  // Al publicar, el índice va dentro de la propia página y no hace falta pedirlo.
  const inline = document.getElementById('index-data');
  if (inline) return JSON.parse(inline.textContent);
  const res = await fetch('data/projects.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`índice ${res.status}`);
  return res.json();
}

let shown = '';
function setProjects(list, draw = render) {
  // Lo normal es que GitHub confirme lo que ya se ve: no hay que recalcular nada.
  const signature = JSON.stringify(list.map((p) => [p.id, p.techs]));
  const same = signature === shown;
  shown = signature;
  state.projects = list.map((p) => withOverrides(p, config));
  state.counts = countTechs(state.projects);
  if (state.selected && !state.projects.some((p) => p.id === state.selected)) closePanel();
  if (!same) unit = {};
  draw();
}

function graphData() {
  const { nodes, links } = structure(state.projects, new Set([...state.counts.keys(), ...state.wanted]));
  const label = (n) => (n.kind === 'me' ? 'Pablo' : n.kind === 'project' ? n.project.name : techName(n.tech, lang));
  return { nodes: nodes.map((n) => ({ id: n.id, kind: n.kind, label: label(n), ...look(n, state.counts) })), links };
}

// ---------- colocación ----------

function layout() {
  const { nodes, links } = graphData();
  graph.setData(nodes, links);
  const box = graph.box;
  const filtering = state.wanted.length > 0;
  result = filtering ? arrange(state.projects, state.wanted, state.mode, state.named) : null;

  if (state.view === 'match' && filtering) {
    const titles = {
      center: t(!result.center.length ? 'zone_none' : state.mode === 'cv' ? 'cv_results' : state.mode === 'offer' ? 'best' : state.wanted.length === 2 ? 'both' : 'every'),
      side: (techs) => groupName(techs, state.wanted.length),
      some: t('partly'),
      more: (n) => t('n_more', n),
    };
    const { pos, heads, size } = layoutMatch(result, state.wanted, box, titles, new Map(nodes.map((n) => [n.id, n.label])));
    // Los títulos son nodos sin punto: así se mueven, aparecen y se amplían con los demás.
    for (const h of heads) {
      const id = `h:${h.label}`;
      nodes.push({ id, kind: 'head', label: h.label, color: '', r: 0, x: h.x, y: h.y, z: 0, gold: h.gold });
      pos.set(id, h);
    }
    graph.setData(nodes, []);
    const best = new Set(result.center.map((m) => m.project.id));
    const near = [];
    for (const m of [...result.center, ...result.sides.flatMap((s) => s.items)]) {
      if (!pos.has(m.project.id)) continue;
      const gold = best.has(m.project.id);
      for (const id of m.exact) near.push({ a: `t:${id}`, b: m.project.id, gold });
      for (const n of m.near) near.push({ a: `t:${n.want}`, b: m.project.id, gold, dashed: true });
    }
    graph.setLinks(near);
    const missing = new Set(result.missing);
    graph.arrange(pos, {
      solid: false,
      curved: true,
      look: (n) => {
        if (!pos.has(n.id)) return { a: 0 };
        if (n.kind === 'head') return { a: 1, label: true, side: 1, text: [13, 400, n.gold ? 'accent' : 'soft'] };
        if (n.kind === 'tech') {
          const none = missing.has(n.id.slice(2));
          return { a: none ? 0.55 : 1, label: true, hollow: none, hub: true, side: -1, text: [size.hub, 400, 'ink'] };
        }
        return { a: 1, label: true, side: 1, text: [size.row, best.has(n.id) ? 600 : 400, 'ink'] };
      },
    });
    return;
  }

  let pos;
  if (state.view === 'radial') pos = layoutRadial(nodes, links, box, state.selected || 'me');
  else {
    const dims = state.view === '3d' ? 3 : 2;
    unit[dims] ||= forceUnit(nodes, links, dims);
    // Una tecnología pedida que nadie usa no está en el cálculo guardado: se queda sin dibujar.
    pos = (dims === 3 ? layout3d : layoutFlat)(new Map([...unit[dims]].map(([k, v]) => [k, v])), box);
  }
  const ok = filtering && new Set([...result.center, ...result.sides.flatMap((s) => s.items)].map((m) => m.project.id));
  graph.arrange(pos, {
    solid: state.view === '3d',
    look: (n) => {
      if (n.kind === 'tech' && !state.counts.has(n.id.slice(2))) return { a: 0 };
      if (!filtering) return { a: 1, label: true };
      const on = n.kind === 'tech' ? state.wanted.some((w) => n.id === `t:${w}` || (state.mode === 'offer' && related(w, n.id.slice(2)))) : ok.has(n.id);
      return { a: on ? 1 : 0.16, label: on };
    },
  });
}

// ---------- interfaz ----------

function insets() {
  const size = panels(graph.w, graph.h);
  const open = !!state.panel;
  graph.setInset({
    l: $('left').hidden ? 0 : size.left,
    r: open ? size.right : 0,
    t: small.matches || !($('bar').hidden || $('bar').classList.contains('sr')) ? 52 : 0,
    b: open ? size.bottom : 0,
  });
  const free = graph.w - graph.inset.l - graph.inset.r;
  $('bar').style.left = small.matches ? '' : `${graph.inset.l + free / 2}px`;
  $('bar').style.maxWidth = small.matches ? '' : `${free - 24}px`;
}

/** Cambiar un texto por el mismo también obliga a recolocar: solo se escribe si es distinto. */
const write = (node, text) => node.textContent !== text && (node.textContent = text);

/**
 * Con `soon` reparte el trabajo en tres fotogramas: la barra, el grafo y el panel de resultados.
 * Todo a la vez se nota como un tirón en equipos lentos.
 */
let turn = 0;
function render(soon = false) {
  document.documentElement.lang = lang;
  for (const n of document.querySelectorAll('[data-t]')) write(n, t(n.dataset.t));
  $('q').placeholder = t('search');
  $('q').setAttribute('aria-label', t('search'));
  $('graph').setAttribute('aria-label', t('graph'));
  for (const [id, key] of [['show', 'show'], ['r-close', 'close'], ['offer-close', 'close'], ['back', 'back']]) {
    $(id).setAttribute('aria-label', t(key));
    $(id).title = t(key);
  }
  for (const [id, key] of [['lang', 'other_lang'], ['hide', 'hide'], ['auto', 'auto'], ['fit', 'fit']]) $(id).title = t(key);
  $('gh').href = `https://github.com/${config.user}`;

  const filtering = state.wanted.length > 0;
  $('picked').hidden = !filtering;
  $('picked').firstElementChild.textContent = t('with', state.wanted.map((id) => techName(id, lang)).join(', ').replace(/, ([^,]*)$/, `${t('and')}$1`));
  $('offer-float').hidden = filtering;
  drawCats();
  for (const b of document.querySelectorAll('[data-view]')) {
    if (b.dataset.view === 'match') b.hidden = !filtering;
    b.classList.toggle('on', b.dataset.view === state.view);
    b.setAttribute('aria-pressed', String(b.dataset.view === state.view));
  }
  $('auto').hidden = state.view !== '3d';
  $('auto').setAttribute('aria-pressed', String(graph.auto));
  const [key, ...args] = state.status;
  // Que todo vaya bien no hace falta decirlo: solo se avisa si GitHub no responde.
  const quiet = state.projects.length && !['st_old', 'st_none'].includes(key);
  write($('status'), [state.projects.length && t('status', state.projects.length), !quiet && t(key, ...args)].filter(Boolean).join(' '));

  result = filtering ? arrange(state.projects, state.wanted, state.mode, state.named) : null;
  $('see').hidden = !filtering;
  if (filtering) write($('see'), t('see', result.center.length + result.sides.reduce((n, s) => n + s.items.length, 0)));
  renderBar();
  document.documentElement.dataset.ready = '';

  const mine = ++turn; // si llega otro cambio, lo que falte de este ya no se hace
  const later = (step) => requestAnimationFrame(() => setTimeout(() => mine === turn && step()));
  const place = () => {
    insets();
    layout();
  };
  if (!soon || !graph.live) {
    renderPanel();
    return place();
  }
  graph.rest();
  later(() => {
    place();
    later(() => {
      renderPanel();
      graph.rest();
    });
  });
}

function drawCats() {
  const { tech, cat } = document.activeElement?.dataset || {};
  renderCats($('cats'), state.counts, state.wanted, openCat, {
    onTech: toggleTech,
    onCat: (c) => {
      openCat = c;
      drawCats();
    },
  });
  if (tech || cat) $('cats').querySelector(tech ? `[data-tech="${tech}"]` : `[data-cat="${cat}"]`)?.focus();
}

function renderBar() {
  const bar = $('bar');
  bar.hidden = !result || !state.projects.length;
  if (bar.hidden) return;
  bar.classList.toggle('sr', state.view === 'match'); // ahí ya lo dicen los títulos: solo se lee en voz alta
  if (state.mode === 'cv') return bar.replaceChildren(el('span', { textContent: `${t('cv_results')}: ${result.center.length}` }));
  if (state.mode === 'offer') {
    const partial = result.sides.reduce((s, g) => s + g.items.length, 0);
    const [n, text, rest] = t('bar_offer', result.center.length, partial);
    bar.replaceChildren(el('span', {}, el('b', { textContent: n }), text), partial ? el('span', { textContent: rest }) : '');
    return;
  }
  const all = state.wanted.map((id) => techName(id, lang)).join(' + ');
  bar.replaceChildren(
    el('span', {}, `${all}: `, el('b', { textContent: String(result.center.length) })),
    ...result.sides.slice(0, 5).map((s) => el('span', { textContent: `${groupName(s.techs, state.wanted.length)}: ${s.items.length}` })),
  );
}

function renderPanel() {
  const { panel } = state;
  const p = panel === 'project' && state.projects.find((x) => x.id === state.selected);
  $('right').hidden = !panel;
  $('list').setAttribute('aria-pressed', String(panel === 'list'));
  $('back').hidden = !(panel === 'project' && state.wanted.length);
  graph.selected = p ? p.id : null;
  if (!panel) return;
  const body = $('r-body');
  if (p) {
    $('r-title').textContent = p.name;
    renderProject(body, p, state.projects, { wanted: state.wanted, mode: state.mode, onProject: openProject, onTech: toggleTech });
  } else if (panel === 'results' && result) {
    $('r-title').textContent = t({ offer: 'offer_results', cv: 'cv_results' }[state.mode] || 'results');
    renderResults(body, result, state.wanted, state.mode, openProject);
  } else {
    $('r-title').textContent = t('all_projects');
    renderList(body, state.projects, openProject);
  }
}

function openProject(id) {
  state.selected = id;
  state.panel = 'project';
  render();
  $('r-body').scrollTop = 0;
  if ($('right').contains(document.activeElement) || document.activeElement === document.body) $('r-title').focus({ preventScroll: true });
}

function closePanel() {
  state.panel = null;
  state.selected = null;
}

function pick(id) {
  if (!id) {
    if (state.panel === 'project') {
      state.selected = null;
      state.panel = state.wanted.length && !small.matches ? 'results' : null;
      render();
    }
  } else if (id.startsWith('t:')) toggleTech(id.slice(2));
  else if (id === 'me') {
    closePanel();
    render();
  } else openProject(id);
}

function toggleTech(id) {
  const on = state.wanted.includes(id);
  setWanted(on ? state.wanted.filter((w) => w !== id) : [...state.wanted, id], state.wanted.length ? state.mode : 'filter');
}

function setWanted(ids, mode = 'filter', { push = true, named = state.named } = {}) {
  state.wanted = ids.filter((id) => byId.has(id));
  state.mode = state.wanted.length ? mode : 'filter';
  state.named = state.mode === 'cv' ? named : [];
  state.selected = null;
  if (state.wanted.length) openCat = byId.get(state.wanted.at(-1)).cat;
  if (state.wanted.length) {
    if (state.view !== 'match') state.free = state.view;
    state.view = 'match';
    // En el móvil el panel taparía medio grafo mientras se elige: solo se abre con una oferta o un CV.
    state.panel = small.matches && mode === 'filter' ? null : 'results';
    if (small.matches && mode !== 'filter') toggleLeft(false, false);
  } else {
    if (state.view === 'match') state.view = state.free;
    state.panel = null;
  }
  Object.assign(graph.cam, { zoom: 1, x: 0, y: 0 });
  if (push) {
    const hash = state.wanted.length ? `#tech=${state.wanted.join(',')}${{ offer: '&offer', cv: `&cv=${state.named.join(',')}` }[state.mode] || ''}` : '';
    history.replaceState(null, '', hash || location.pathname + location.search);
  }
  render(true);
}

function setView(v) {
  if (small.matches) toggleLeft(false, false);
  state.view = v;
  if (v !== 'match') state.free = v;
  Object.assign(graph.cam, { zoom: 1, x: 0, y: 0 });
  render();
}

function toggleLeft(show = $('left').hidden, redraw = true) {
  $('left').hidden = !show;
  $('show').hidden = show;
  if (redraw) {
    insets();
    layout();
  }
}

function toggleList() {
  if (state.panel === 'list' || state.panel === 'results') state.panel = null;
  else state.panel = state.wanted.length ? 'results' : 'list';
  state.selected = null;
  if (small.matches && state.panel) toggleLeft(false, false);
  render();
}

function toggleAuto() {
  stopped = false;
  graph.setAuto(!graph.auto);
  $('auto').setAttribute('aria-pressed', String(graph.auto));
}

function fromHash() {
  const [techs, ...flags] = decodeURIComponent(location.hash.slice(1)).split('&');
  const ids = techs.startsWith('tech=') ? [...new Set(techs.slice(5).split(',').filter((id) => byId.has(id)))] : [];
  const named = flags.find((f) => f.startsWith('cv='))?.slice(3).split(',').filter(Boolean) || [];
  if (ids.join() !== state.wanted.join() || named.join() !== state.named.join()) {
    setWanted(ids, named.length ? 'cv' : flags.includes('offer') ? 'offer' : 'filter', { push: false, named });
  }
}

// ---------- búsqueda ----------

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
function search() {
  const q = plain($('q').value.trim());
  const box = $('found');
  box.hidden = !q;
  if (!q) return;
  const rank = (s) => (plain(s) === q ? 0 : plain(s).startsWith(q) ? 1 : plain(s).includes(q) ? 2 : 9);
  const hits = [
    ...[...state.counts.keys()].map((id) => ({ name: techName(id, lang), info: `${state.counts.get(id)}`, r: rank(techName(id, lang)), go: () => state.wanted.includes(id) || toggleTech(id) })),
    ...state.projects.map((p) => ({ name: p.name, info: t('project'), r: rank(p.name) + 0.5, go: () => openProject(p.id) })),
  ].filter((h) => h.r < 9).sort((a, b) => a.r - b.r).slice(0, 8);
  box.replaceChildren(...(hits.length
    ? hits.map((h) => el('li', {}, el('button', {
        type: 'button',
        onclick: () => {
          $('q').value = '';
          box.hidden = true;
          if (small.matches) toggleLeft(false, false);
          h.go();
        },
      }, h.name, el('small', { textContent: h.info }))))
    : [el('li', {}, el('p', { textContent: t('nothing') }))]));
}

// ---------- eventos ----------

$('q').addEventListener('input', search);
$('q').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('found').querySelector('button')?.click();
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    $('found').querySelector('button')?.focus();
  }
});
$('found').addEventListener('keydown', (e) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const all = [...$('found').querySelectorAll('button')];
  (all[all.indexOf(document.activeElement) + step] || $('q')).focus();
});
$('clear').addEventListener('click', () => setWanted([]));
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => setView(b.dataset.view));
$('list').addEventListener('click', toggleList);
$('auto').addEventListener('click', toggleAuto);
$('fit').addEventListener('click', () => graph.fit());
$('hide').addEventListener('click', () => toggleLeft(false));
$('show').addEventListener('click', () => toggleLeft(true));
$('see').addEventListener('click', () => toggleLeft(false));
// En el móvil la barra tapa casi todo: tocar fuera la cierra, sin pulsar lo que haya debajo.
addEventListener('pointerdown', (e) => {
  if (!small.matches || $('left').hidden || $('left').contains(e.target)) return;
  if (e.target === $('graph')) e.stopPropagation();
  toggleLeft(false);
}, true);
for (const id of ['offer-open', 'offer-float']) $(id).addEventListener('click', openOffer);
$('r-close').addEventListener('click', () => {
  closePanel();
  render();
});
$('back').addEventListener('click', () => {
  state.selected = null;
  state.panel = 'results';
  render();
});
$('lang').addEventListener('click', () => {
  setLang(lang === 'es' ? 'en' : 'es');
  render();
  offerDialog?.then((o) => o.render());
});
addEventListener('hashchange', fromHash);
let timer;
addEventListener('resize', () => {
  graph.resize();
  clearTimeout(timer);
  timer = setTimeout(() => {
    insets();
    layout();
  }, 80);
});

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('offer').open) return;
  if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) {
    if (e.key === 'Escape') {
      $('q').value = '';
      search();
      e.target.blur();
    }
    return;
  }
  const keys = {
    1: () => setView('3d'),
    2: () => setView('radial'),
    3: () => setView('flat'),
    l: toggleList,
    r: () => state.view === '3d' && toggleAuto(),
    f: () => graph.fit(),
    h: () => toggleLeft(),
    o: openOffer,
    '/': () => {
      toggleLeft(true);
      $('q').focus();
    },
    '+': () => graph.zoomBy(1.2),
    '-': () => graph.zoomBy(1 / 1.2),
    Escape: () => {
      if (state.panel === 'project') pick(null);
      else if (state.wanted.length) setWanted([]);
      else if (state.panel) {
        closePanel();
        render();
      }
    },
  };
  const run = keys[e.key.toLowerCase()] || keys[e.key];
  if (run) {
    e.preventDefault();
    run();
  }
});

// ---------- arranque ----------

if (small.matches) toggleLeft(false, false);
graph.auto = !reduced;

const index = await loadIndex().catch((e) => {
  console.warn('Sin índice publicado:', e);
  return null;
});
let checked = 0;
let last = '';
async function update() {
  checked = Date.now();
  const { refresh } = await import('./data.js');
  const live = await refresh(index);
  const text = JSON.stringify(live);
  if (text === last) return;
  last = text;
  state.status = ['st_live'];
  setProjects(live);
}
const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
if (index && !location.hash) {
  // Primero el grafo; los paneles, justo después.
  setProjects(index.projects, () => {
    // La publicación deja calculadas las posiciones de la vista 3D, en el orden de structure().
    const ready = globalThis.__positions;
    if (ready) unit[3] = new Map(graphData().nodes.map((n, i) => [n.id, ready[i]]));
    insets();
    layout();
  });
  await frame();
  render();
} else if (index) setProjects(index.projects);
else render();
fromHash();
try {
  // Primero se pinta; lo que sirve para actualizar se descarga después.
  await frame();
  loadOffer().catch(() => {}); // así el diálogo se abre al momento
  await update();
} catch (e) {
  console.warn('GitHub no responde:', e);
  state.status = index ? ['st_old', date(index.generated)] : ['st_none'];
  render();
}

// Volver a una pestaña que se quedó abierta también cuenta como entrar.
const AGAIN = 5 * 60_000;
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && Date.now() - checked > AGAIN) update().catch((e) => console.warn('GitHub no responde:', e));
});

// Solo en la web publicada: guarda una copia para que las siguientes visitas no esperen a la red.
if (document.documentElement.dataset.version) navigator.serviceWorker?.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
