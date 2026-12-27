import { finish, scanTechs } from './catalog.js';

const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Cómo puede aparecer un proyecto en un texto: los `aliases` de config.js o, si no hay, su nombre. */
function* patterns({ name, aliases }) {
  if (aliases) return aliases;
  // Un nombre muy corto o que ya es una tecnología («docker») aparecería en cualquier texto.
  if (name.length < 4 || (yield* scanTechs(name)).length) return [];
  return [name.split(/[-_\s]+/).filter(Boolean).map(quote).join('[-_\\s]*')];
}

/** Como findProjects, pero con pausas para poder repartir el trabajo. */
export function* scanProjects(text, projects) {
  const clean = text.normalize('NFKC');
  const hits = [];
  for (const p of projects) {
    let first = Infinity;
    for (const s of yield* patterns(p)) {
      const at = clean.search(new RegExp(`(?<![\\p{L}\\p{N}_])(?:${s})(?![\\p{L}\\p{N}_])`, 'iu'));
      if (at >= 0) first = Math.min(first, at);
      yield;
    }
    if (first < Infinity) hits.push([first, p]);
  }
  return hits.sort((a, b) => a[0] - b[0]).map((h) => h[1]);
}

/** Proyectos que se citan en un CV, por orden de aparición. */
export const findProjects = (text, projects) => finish(scanProjects(text, projects));

/** Lo que se pide al grafo: las tecnologías del CV que usan esos proyectos o, si no nombra ninguna, las de los proyectos. */
export function techsOf(projects, techs) {
  const used = new Set(projects.flatMap((p) => p.techs));
  const both = techs.filter((id) => used.has(id));
  return both.length ? both : [...used];
}
