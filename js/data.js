// Actualización desde GitHub: compara el índice publicado con lo que hay ahora y analiza solo lo que ha cambiado.
import { config } from '../config.js';
import { DETECT_VERSION } from './core/detect.js';
import { analyse, basics, blobs, isVisible, rawUrl, treeUrl } from './core/project.js';

const KEY = 'portfolio-cache-v2';
const MAX_LIVE = 15; // repos que se analizan por visita: 1 petición cada uno, de las 60/hora gratuitas

function readCache() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY));
    return c?.version === DETECT_VERSION ? c.projects : {};
  } catch {
    return {};
  }
}

function writeCache(projects) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: DETECT_VERSION, projects }));
  } catch {
    // Sin espacio o en modo privado: solo se pierde la caché.
  }
}

async function getJson(url) {
  const res = await fetch(url, { cache: 'no-cache', headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw Object.assign(new Error(`GitHub ${res.status}`), { status: res.status });
  return res.json();
}

async function listRepos() {
  const repos = [];
  for (let page = 1; page <= 5; page++) {
    const batch = await getJson(`https://api.github.com/users/${config.user}/repos?per_page=100&sort=pushed&page=${page}`);
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  repos.push(...(await Promise.all(config.extraRepos.map((r) => getJson(`https://api.github.com/repos/${r}`)))));
  return repos.filter((r) => isVisible(r, config));
}

/** Lista de repos al día. Los que no han cambiado no gastan ninguna petición. */
export async function refresh(index) {
  // La página lleva un índice resumido; el completo dice además de qué archivo sale cada tecnología.
  index = await fetch('data/projects.json').then((r) => (r.ok ? r.json() : index)).catch(() => index);
  const repos = await listRepos();
  const cache = readCache();
  const known = new Map((index?.version === DETECT_VERSION ? index.projects : []).map((p) => [p.id, p]));
  const stale = new Map((index?.projects || []).map((p) => [p.id, p]));
  const kept = {};
  let budget = MAX_LIVE;

  const projects = await Promise.all(
    repos.map(async (repo) => {
      const same = [cache[repo.full_name], known.get(repo.full_name)].find((p) => p?.pushed === repo.pushed_at);
      if (same) {
        if (same === cache[repo.full_name]) kept[repo.full_name] = same;
        return { ...same, ...basics(repo) };
      }
      if (budget-- > 0) {
        try {
          const json = await getJson(treeUrl(repo)).catch((e) => {
            if (e.status === 409) return {}; // repo vacío
            throw e;
          });
          let failed = false;
          const read = async (path) => {
            const r = await fetch(rawUrl(repo, path, json.sha)).catch(() => null);
            if (r?.ok) return r.text();
            if (r?.status !== 404) failed = true;
            return null;
          };
          const project = await analyse(repo, { tree: blobs(json), read });
          // Un análisis a medias no se guarda: se repite en la próxima visita.
          if (failed) throw new Error(`Faltan archivos de ${repo.name}`);
          return (kept[repo.full_name] = project);
        } catch {
          // Sin cuota o sin red a medias: se usa lo último que se sepa.
        }
      }
      const old = stale.get(repo.full_name);
      return { ...(old || { langs: [], techs: [], why: {}, readme: '' }), ...basics(repo) };
    }),
  );
  writeCache(kept);
  return projects.sort((a, b) => b.pushed.localeCompare(a.pushed));
}
