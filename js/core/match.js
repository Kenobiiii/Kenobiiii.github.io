import { byId } from './catalog.js';

/** ¿Son tecnologías distintas pero equivalentes en la práctica (MariaDB y MySQL)? */
export function related(a, b) {
  const fam = byId.get(a)?.fam;
  return a !== b && !!fam && fam === byId.get(b)?.fam;
}

/**
 * Compara un proyecto con las tecnologías pedidas.
 * Exacta = 1 punto; de la misma familia = 0,5 (solo si allowRelated).
 */
export function matchProject(project, wanted, allowRelated = false) {
  const have = new Set(project.techs);
  const exact = [];
  const near = [];
  for (const w of wanted) {
    if (have.has(w)) exact.push(w);
    else if (allowRelated) {
      const alt = project.techs.find((t) => related(t, w));
      if (alt) near.push({ want: w, have: alt });
    }
  }
  const score = exact.length + near.length * 0.5;
  return { project, exact, near, score, full: wanted.length > 0 && exact.length === wanted.length };
}

/**
 * Reparte los proyectos: `center`, `sides` (agrupados por lo que cumplen) y `rest`.
 * Con un filtro, el centro son los que tienen TODAS las tecnologías.
 * Con una oferta casi nadie las tiene todas: el centro son los de mayor puntuación.
 * Con un CV, el centro son los proyectos que cita (`named`), en su orden, y no hay parciales.
 */
export function arrange(projects, wanted, mode = 'filter', named = []) {
  if (mode === 'cv') {
    const all = projects.map((p) => matchProject(p, wanted));
    const at = (m) => named.indexOf(m.project.name);
    return {
      center: all.filter((m) => at(m) >= 0).sort((a, b) => at(a) - at(b)),
      sides: [],
      rest: all.filter((m) => at(m) < 0),
      missing: wanted.filter((w) => !all.some((m) => m.exact.includes(w))),
    };
  }
  const offer = mode === 'offer';
  const all = projects
    .map((p) => matchProject(p, wanted, offer))
    .sort((a, b) => b.score - a.score || b.exact.length - a.exact.length || a.project.name.localeCompare(b.project.name));
  const best = all[0]?.score || 0;
  const isCenter = (m) => m.full || (offer && m.score > 0 && m.score >= best * 0.75);
  const center = all.filter(isCenter);
  const sides = new Map();
  for (const m of all) {
    if (m.score === 0 || isCenter(m)) continue;
    const met = wanted.filter((w) => m.exact.includes(w) || m.near.some((n) => n.want === w));
    const key = met.join('+');
    if (!sides.has(key)) sides.set(key, { techs: met, items: [] });
    sides.get(key).items.push(m);
  }
  return {
    center,
    sides: [...sides.values()].sort((a, b) => b.techs.length - a.techs.length || b.items.length - a.items.length),
    rest: all.filter((m) => m.score === 0),
    missing: wanted.filter((w) => !all.some((m) => m.exact.includes(w))),
  };
}
