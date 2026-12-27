// Panel derecho y chips. Todo con textContent: los datos vienen de GitHub y no se tratan como HTML.
import { COLORS, projectColor } from './core/looks.js';
import { byId, techName } from './core/catalog.js';
import { matchProject } from './core/match.js';
import { date, lang, t } from './i18n.js';

export function el(tag, props = {}, ...children) {
  const { data, ...rest } = props;
  const n = Object.assign(document.createElement(tag), rest);
  if (data) Object.assign(n.dataset, data);
  n.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return n;
}

/** Manda la descripción de GitHub; la de config.js es para los repos que no tienen. */
export const describeProject = (p) => p.about || p.description?.[lang] || p.readme || '';
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : null);
const section = (title, ...body) => el('section', {}, el('h3', { textContent: title }), ...body);

function card(p, onProject, m, wanted) {
  const chips = el('div', { className: 'chips' });
  if (m) {
    for (const id of m.exact) chips.append(el('span', { className: 'chip on', textContent: techName(id, lang) }));
    for (const n of m.near) chips.append(el('span', { className: 'chip near', textContent: t('near', techName(n.have, lang), techName(n.want, lang)) }));
  } else {
    for (const id of p.techs.slice(0, 5)) chips.append(el('span', { className: 'chip', textContent: techName(id, lang) }));
  }
  const dot = el('span', { className: 'dot' });
  dot.style.background = projectColor(p);
  const count = m && wanted.length > 1 && [t('met', m.exact.length, wanted.length), m.near.length && t('met_near', m.near.length)].filter(Boolean).join(' · ');
  return el('button', { type: 'button', className: 'card', onclick: () => onProject(p.id) },
    dot, el('strong', { textContent: p.name }), count && el('em', { textContent: count }), chips);
}

export function renderList(body, projects, onProject) {
  body.replaceChildren(...projects.map((p) => card(p, onProject)));
}

const joined = (ids) => ids.map((i) => techName(i, lang)).join(' + ');
export const groupName = (techs, total) => t(techs.length === 1 && total > 1 ? 'only' : 'some', joined(techs));

export function renderResults(body, result, wanted, mode, onProject) {
  // En un CV no se cuenta «2 de 14»: esas tecnologías son de todos sus proyectos juntos.
  const cards = (items) => items.map((m) => card(m.project, onProject, m, mode === 'cv' ? [] : wanted));
  const out = [];
  const title = mode === 'cv' ? t('cv_here') : mode === 'offer' ? t('best') : wanted.length > 1 ? joined(wanted) : techName(wanted[0], lang);
  if (result.center.length) out.push(section(`${title} (${result.center.length})`, ...cards(result.center)));
  else out.push(el('p', { className: 'muted', textContent: t(mode === 'offer' ? 'none_offer' : 'none_all') }));
  for (const s of result.sides) out.push(section(`${groupName(s.techs, wanted.length)} (${s.items.length})`, ...cards(s.items)));
  if (result.missing.length) {
    out.push(section(t('missing'), el('div', { className: 'chips' }, result.missing.map((id) => el('span', { className: 'chip miss', textContent: techName(id, lang) })))));
  }
  body.replaceChildren(...out);
}

export function renderProject(body, p, projects, { wanted, mode, onProject, onTech }) {
  const out = [el('p', { className: describeProject(p) ? '' : 'muted', textContent: describeProject(p) || t('no_desc') })];
  const home = safeUrl(p.homepage);
  out.push(el('div', { className: 'actions' },
    el('a', { className: 'btn', href: safeUrl(p.url) || '#', target: '_blank', rel: 'noopener', textContent: t('open') }),
    home && el('a', { className: 'btn', href: home, target: '_blank', rel: 'noopener', textContent: t('demo') })));

  if (p.langs.length) {
    const bar = el('div', { className: 'langs' });
    const legend = el('div', { className: 'legend' });
    for (const l of p.langs) {
      const c = COLORS[l.id] || '#8fa3aa';
      const part = el('span');
      part.style.cssText = `flex:${l.share};background:${c}`;
      const dot = el('span', { className: 'dot' });
      dot.style.background = c;
      bar.append(part);
      legend.append(el('span', {}, dot, `${techName(l.id, lang)} ${Math.round(l.share * 100)} %`));
    }
    out.push(section(t('languages'), bar, legend));
  }

  const m = matchProject(p, wanted, mode === 'offer');
  const nearIds = new Set(m.near.map((n) => n.have));
  out.push(section(t('techs'), p.techs.length
    ? el('div', { className: 'chips' }, p.techs.map((id) => el('button', {
        type: 'button', className: `chip${wanted.includes(id) ? ' on' : nearIds.has(id) ? ' near' : ''}`, textContent: techName(id, lang), title: p.why?.[id] || '', onclick: () => onTech(id),
      })))
    : el('p', { className: 'muted', textContent: t('no_tech') })));

  const facts = el('dl');
  for (const [k, v] of [['updated', date(p.pushed)], ['created', date(p.created)], ['stars', p.stars || null]]) {
    if (v) facts.append(el('dt', { textContent: t(k) }), el('dd', { textContent: String(v) }));
  }
  out.push(el('section', {}, facts));

  // Parecidos: tecnologías en común, y las poco frecuentes pesan más.
  const freq = new Map();
  for (const o of projects) for (const id of o.techs) freq.set(id, (freq.get(id) || 0) + 1);
  const similar = projects
    .filter((o) => o.id !== p.id)
    .map((o) => {
      const exact = o.techs.filter((id) => p.techs.includes(id));
      return { project: o, exact, near: [], s: exact.reduce((a, id) => a + 1 / freq.get(id), 0) };
    })
    .filter((o) => o.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 4);
  if (similar.length) out.push(section(t('similar'), ...similar.map((o) => card(o.project, onProject, o, []))));
  body.replaceChildren(...out);
}

/** Dos columnas: las categorías y, al lado, las tecnologías de la que está abierta. */
export function renderCats(box, counts, wanted, open, { onTech, onCat }) {
  const cats = new Map();
  for (const id of new Set([...wanted, ...counts.keys()])) {
    const cat = byId.get(id)?.cat;
    if (!cat) continue;
    if (!cats.has(cat)) cats.set(cat, []);
    cats.get(cat).push(id);
  }
  const names = t('cat');
  const list = Object.keys(names).filter((c) => cats.has(c));
  if (!cats.has(open)) open = list[0];
  if (!open) return box.replaceChildren();
  const left = list.map((c) => {
    const picked = cats.get(c).filter((id) => wanted.includes(id)).length;
    const b = el('button', { type: 'button', onclick: () => onCat(c), data: { cat: c } }, names[c], picked > 0 && el('b', { textContent: ` ${picked}` }));
    b.setAttribute('aria-pressed', String(c === open));
    return b;
  });
  const ids = cats.get(open).sort((a, b) => (counts.get(b) || 0) - (counts.get(a) || 0) || techName(a, lang).localeCompare(techName(b, lang)));
  const right = ids.map((id) => {
    const b = el('button', { type: 'button', title: t('uses', counts.get(id) || 0), onclick: () => onTech(id), data: { tech: id } }, techName(id, lang));
    b.setAttribute('aria-pressed', String(wanted.includes(id)));
    return b;
  });
  box.replaceChildren(el('div', {}, el('h2', { textContent: t('tech') }), left), el('div', { className: 'techs' }, el('h2', { textContent: names[open] }), right));
}
