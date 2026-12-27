import { findTechs } from './catalog.js';

const quote = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Cómo puede aparecer un proyecto en un texto: los `aliases` de config.js o, si no hay, su nombre. */
function patterns({ name, aliases }) {
  if (aliases) return aliases;
  // Un nombre muy corto o que ya es una tecnología («docker») aparecería en cualquier texto.
  if (name.length < 4 || findTechs(name).length) return [];
  return [name.split(/[-_\s]+/).filter(Boolean).map(quote).join('[-_\\s]*')];
}

/** Proyectos que se citan en un CV, por orden de aparición. */
export function findProjects(text, projects) {
  const clean = text.normalize('NFKC');
  const hits = [];
  for (const p of projects) {
    const at = patterns(p).map((s) => clean.search(new RegExp(`(?<![\\p{L}\\p{N}_])(?:${s})(?![\\p{L}\\p{N}_])`, 'iu'))).filter((i) => i >= 0);
    if (at.length) hits.push([Math.min(...at), p]);
  }
  return hits.sort((a, b) => a[0] - b[0]).map((h) => h[1]);
}

/** Lo que se pide al grafo: las tecnologías del CV que usan esos proyectos o, si no nombra ninguna, las de los proyectos. */
export function techsOf(projects, techs) {
  const used = new Set(projects.flatMap((p) => p.techs));
  const both = techs.filter((id) => used.has(id));
  return both.length ? both : [...used];
}
