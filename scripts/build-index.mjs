// Genera data/projects.json con todos los repos públicos. Lo ejecuta la Action; también sirve en local.
// GITHUB_TOKEN es opcional: solo sube el límite de peticiones.
import { mkdir, writeFile } from 'node:fs/promises';
import { config } from '../config.js';
import { DETECT_VERSION } from '../js/core/detect.js';
import { analyse, blobs, isVisible, rawUrl, treeUrl } from '../js/core/project.js';

const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-index' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function api(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw Object.assign(new Error(`${res.status} ${url}`), { status: res.status });
  return res.json();
}

async function listRepos() {
  const repos = [];
  for (let page = 1; ; page++) {
    const batch = await api(`https://api.github.com/users/${config.user}/repos?per_page=100&page=${page}`);
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  for (const full of config.extraRepos) repos.push(await api(`https://api.github.com/repos/${full}`));
  return repos.filter((r) => isVisible(r, config));
}

async function read(repo, path, sha) {
  const res = await fetch(rawUrl(repo, path, sha));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return res.text();
}

const repos = await listRepos();
const projects = await Promise.all(
  repos.map(async (repo) => {
    // 409 = repo vacío. Cualquier otro error para la Action: mejor el índice de ayer que uno a medias.
    const json = await api(treeUrl(repo)).catch((e) => {
      if (e.status === 409) return {};
      throw e;
    });
    return analyse(repo, { tree: blobs(json), read: (p) => read(repo, p, json.sha) });
  }),
);
projects.sort((a, b) => b.pushed.localeCompare(a.pushed));

await mkdir(new URL('../data/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../data/projects.json', import.meta.url),
  `${JSON.stringify({ version: DETECT_VERSION, generated: new Date().toISOString(), projects }, null, 1)}\n`,
);
for (const p of projects) console.log(p.name.padEnd(22), p.techs.join(' '));
