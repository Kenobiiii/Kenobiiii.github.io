// De un repo de la API de GitHub a la ficha que usa la web.
import { detect } from './detect.js';

const lower = (s) => s.toLowerCase();

export function isVisible(repo, config) {
  if (repo.private) return false;
  if (config.hideForks && repo.fork) return false;
  return !config.hidden.map(lower).includes(lower(repo.name));
}

/** Datos que vienen en la lista de repos: se refrescan en cada visita sin gastar más peticiones. */
export function basics(repo) {
  return {
    id: repo.full_name,
    name: repo.name,
    url: repo.html_url,
    homepage: repo.homepage || '',
    about: repo.description || '',
    branch: repo.default_branch,
    created: repo.created_at,
    pushed: repo.pushed_at,
    stars: repo.stargazers_count,
    archived: !!repo.archived,
  };
}

/** Analiza el contenido del repo. `tree` y `read` los pone quien llama. */
export async function analyse(repo, { tree, read }) {
  const { langs, techs, why, readme } = await detect({ tree, read, topics: repo.topics || [] });
  return { ...basics(repo), langs, techs, why, readme };
}

/** Aplica las correcciones de config.js. Se hace al mostrar, para no guardarlas en la caché. */
export function withOverrides(project, config) {
  const o = config.overrides[project.name] || {};
  const removed = new Set(o.remove || []);
  const techs = [...new Set([...project.techs, ...(o.add || [])])].filter((t) => !removed.has(t));
  return { ...project, techs, langs: project.langs.filter((l) => !removed.has(l.id)), description: o.description || null };
}

export const treeUrl = (repo) => `https://api.github.com/repos/${repo.full_name}/git/trees/${encodeURIComponent(repo.default_branch)}?recursive=1`;
export const rawUrl = (repo, path) =>
  `https://raw.githubusercontent.com/${repo.full_name}/${encodeURIComponent(repo.default_branch)}/${path.split('/').map(encodeURIComponent).join('/')}`;
export const blobs = (json) => (json.tree || []).filter((f) => f.type === 'blob').map((f) => ({ path: f.path, size: f.size }));
