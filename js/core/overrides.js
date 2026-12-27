/** Aplica las correcciones de config.js. Se hace al mostrar, para no guardarlas en la caché. */
export function withOverrides(project, config) {
  const o = config.overrides[project.name] || {};
  const removed = new Set(o.remove || []);
  const techs = [...new Set([...project.techs, ...(o.add || [])])].filter((t) => !removed.has(t));
  return { ...project, techs, langs: project.langs.filter((l) => !removed.has(l.id)), description: o.description || null, aliases: o.aliases || null };
}
