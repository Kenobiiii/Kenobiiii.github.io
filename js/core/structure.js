// Qué nodos y líneas tiene el grafo. Lo usan la web y la Action, que calcula las posiciones por adelantado.

export function countTechs(projects) {
  const counts = new Map();
  for (const p of projects) for (const id of p.techs) counts.set(id, (counts.get(id) || 0) + 1);
  return counts;
}

export function structure(projects, techs = countTechs(projects).keys()) {
  const nodes = [{ id: 'me', kind: 'me' }, ...projects.map((p) => ({ id: p.id, kind: 'project', project: p })), ...[...techs].map((id) => ({ id: `t:${id}`, kind: 'tech', tech: id }))];
  const links = [];
  for (const p of projects) {
    links.push({ a: 'me', b: p.id, kind: 'me' });
    for (const id of p.techs) links.push({ a: p.id, b: `t:${id}` });
  }
  return { nodes, links };
}
