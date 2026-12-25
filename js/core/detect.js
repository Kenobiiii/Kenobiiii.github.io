// Averigua qué tecnologías usa un repo a partir de su árbol de archivos y de unos pocos ficheros clave.
// No sabe de dónde salen los datos: recibe `tree` y una función `read(path)`, así que sirve en Node y en el navegador.
import { catalog, byId } from './catalog.js';

/** Se incluye en la clave de caché: súbelo si cambia la detección. */
export const DETECT_VERSION = 1;

// Código de terceros copiado dentro del repo: no dice nada de lo que sabe hacer el autor.
const VENDORED = /(^|\/)(mlx(42)?|minilibx[\w-]*|glfw|node_modules|vendor|third[_-]?party|external|dist|build|\.?venv|site-packages|__pycache__|\.claude|coverage)\//i;
const GENERATED = /(\.min\.\w+|\.lock|-lock\.\w+|\.d\.ts)$/i;
const TESTS = /(^|\/)(tests?|__tests__|evals?|examples?|samples?|_template)(\/|_)/i;

const MIN_SHARE = 0.03; // un lenguaje cuenta a partir del 3 % del código propio
const MAX_FILES = 28;
const MAX_SIZE = 200_000;

const extOf = (path) => /\.([A-Za-z0-9]+)$/.exec(path)?.[1];
const extLang = new Map(catalog.flatMap((t) => (t.ext || []).map((e) => [e, t.id])));
const fileRules = catalog.flatMap((t) => (t.file || []).map((f) => [new RegExp(f), t.id]));
const imgRules = catalog.flatMap((t) => (t.img || []).map((i) => [new RegExp(`^${i}$`), t.id]));
const pkgMap = new Map(catalog.flatMap((t) => (t.pkg || []).map((p) => [p.toLowerCase(), t.id])));
const incMap = new Map(catalog.flatMap((t) => (t.inc || []).map((i) => [i, t.id])));
const textRules = catalog.flatMap((t) => (t.text || []).map((x) => [new RegExp(x, 'i'), t.id]));

export function languagesOf(tree) {
  const bytes = new Map();
  for (const f of tree) {
    if (VENDORED.test(f.path) || GENERATED.test(f.path)) continue;
    const id = extLang.get(extOf(f.path));
    if (id) bytes.set(id, (bytes.get(id) || 0) + (f.size || 0));
  }
  // Las cabeceras .h de un proyecto C++ son C++.
  if (bytes.has('cpp') && bytes.has('c') && !tree.some((f) => /\.c$/.test(f.path) && !VENDORED.test(f.path))) {
    bytes.set('cpp', bytes.get('cpp') + bytes.get('c'));
    bytes.delete('c');
  }
  const total = [...bytes.values()].reduce((a, b) => a + b, 0);
  if (!total) return [];
  return [...bytes]
    .map(([id, b]) => ({ id, share: b / total }))
    .filter((l) => l.share >= MIN_SHARE)
    .sort((a, b) => b.share - a.share)
    .map((l) => ({ id: l.id, share: Math.round(l.share * 1000) / 1000 }));
}

const isManifest = (p) => /(^|\/)(requirements[\w.-]*\.txt|pyproject\.toml|package\.json|Cargo\.toml)$/.test(p);
const isDocker = (p) => /(^|\/)(Dockerfile(\.\w+)?|(docker-)?compose(\.\w+)?\.ya?ml)$/.test(p);
const isEnv = (p) => /(^|\/)(\.env\.(example|sample|template)|alembic\.ini)$/.test(p);
const isScript = (p) => /\.sh$/.test(p);

/** Elige qué archivos merece la pena leer, los más reveladores primero. */
export function pickFiles(tree) {
  const own = tree.filter((f) => !VENDORED.test(f.path) && (f.size || 0) <= MAX_SIZE);
  const depth = (f) => f.path.split('/').length;
  const take = (test, n) =>
    own.filter((f) => test(f.path)).sort((a, b) => TESTS.test(a.path) - TESTS.test(b.path) || depth(a) - depth(b)).slice(0, n);
  const headers = take((p) => /\.(h|hpp)$/.test(p), 6);
  const sources = headers.length >= 1 ? [] : take((p) => /\.(c|cpp)$/.test(p), 4);
  const picked = [
    ...take(isManifest, 8),
    ...take(isDocker, 6),
    ...take(isEnv, 2),
    ...headers,
    ...sources,
    ...take((p) => /\.py$/.test(p), 6),
    ...take(isScript, 3),
  ];
  return [...new Set(picked.map((f) => f.path))].slice(0, MAX_FILES);
}

function packagesIn(path, text) {
  if (path.endsWith('package.json')) {
    try {
      const j = JSON.parse(text);
      return Object.keys({ ...j.dependencies, ...j.devDependencies });
    } catch {
      return [];
    }
  }
  if (path.endsWith('.txt')) {
    return text.split('\n').map((l) => /^\s*([A-Za-z0-9][\w.-]*)/.exec(l)?.[1]).filter(Boolean);
  }
  if (path.endsWith('Cargo.toml')) {
    const deps = text.split(/^\[(?:[\w-]+\.)*(?:dev-|build-)?dependencies\]$/m).slice(1).map((s) => s.split(/^\[/m)[0]).join('\n');
    return [...deps.matchAll(/^([\w-]+)\s*=/gm)].map((m) => m[1]);
  }
  // pyproject.toml: "paquete>=1.0" en las listas
  return [...text.matchAll(/^\s*(?:[\w-]+\s*=\s*\[)?\s*"([A-Za-z][\w.-]*)(?:\[[^\]]*\])?\s*(?:[<>=!~][^"]*)?"/gm)].map((m) => m[1]);
}

function imagesIn(text) {
  const clean = text.replace(/^\s*#.*$/gm, '').replace(/\\\s*\n/g, ' ');
  const out = [];
  for (const m of clean.matchAll(/^\s*(?:FROM(?:\s+--\S+)*|image:)\s+["']?([^\s"']+)/gm)) {
    out.push(m[1].split('@')[0].split(':')[0].split('/').pop());
  }
  for (const m of clean.matchAll(/(?:apt(?:-get)?\s+(?:-\S+\s+)*install|apk\s+(?:-\S+\s+)*add)\s+([^&;|\n]+)/g)) {
    out.push(...m[1].split(/\s+/).filter((w) => w && !w.startsWith('-')).map((w) => w.split('=')[0]));
  }
  return out;
}

const pyImports = (text) => [...text.matchAll(/^\s*(?:from|import)\s+([A-Za-z_]\w*)/gm)].map((m) => m[1]);
const cIncludes = (text) => [...text.matchAll(/^\s*#\s*include\s*[<"]([^>"]+)[>"]/gm)].map((m) => m[1]);

/** Primer párrafo con sentido del README. */
export function describe(readme) {
  if (!readme) return '';
  const plain = readme
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<h\d[^>]*>[\s\S]*?<\/h\d>/gi, '')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  for (const block of plain.split(/\n\s*\n/)) {
    const line = block.trim();
    if (!line || /^([#|>\-*+=]|\d+\.|!\[|\[!\[)/.test(line.replace(/^\*\*/, '')) || /42 curriculum/i.test(line)) continue;
    const text = line
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/[*_`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length < 30) continue;
    return text.length > 260 ? `${text.slice(0, 257).replace(/\s+\S*$/, '')}…` : text;
  }
  return '';
}

/**
 * @param {{tree: {path: string, size?: number}[], read: (path: string) => Promise<string|null>, topics?: string[]}} input
 * @returns {Promise<{langs: {id: string, share: number}[], techs: string[], why: Record<string, string>, readme: string}>}
 */
export async function detect({ tree, read, topics = [] }) {
  const why = {};
  const add = (id, reason) => {
    if (id && !(id in why)) why[id] = reason;
  };

  const langs = languagesOf(tree);
  for (const l of langs) add(l.id, `${Math.round(l.share * 100)} %`);

  for (const { path } of tree) {
    for (const [re, id] of fileRules) {
      // MLX es justo lo que se descarta como código ajeno, pero que esté ahí sí indica que se usa.
      if (re.test(path) && (id === 'mlx' || !VENDORED.test(path))) add(id, path);
    }
  }

  const paths = pickFiles(tree);
  const texts = await Promise.all(paths.map((p) => read(p).catch(() => null)));
  paths.forEach((path, i) => {
    const text = texts[i];
    if (!text) return;
    if (isManifest(path)) for (const p of packagesIn(path, text)) add(pkgMap.get(p.toLowerCase()), path);
    if (isDocker(path)) {
      for (const img of imagesIn(text)) for (const [re, id] of imgRules) if (re.test(img)) add(id, path);
    }
    if (isDocker(path) || isEnv(path) || isScript(path)) for (const [re, id] of textRules) if (re.test(text)) add(id, path);
    if (/\.py$/.test(path)) for (const p of pyImports(text)) add(pkgMap.get(p.toLowerCase()), path);
    if (/\.(c|h|cpp|hpp)$/.test(path)) for (const h of cIncludes(text)) add(incMap.get(h), path);
  });

  for (const t of topics) if (byId.has(t)) add(t, 'topic');

  // Lo que se da por usado (MariaDB → SQL). El bucle también recorre lo que se va añadiendo.
  const queue = Object.keys(why);
  for (const id of queue) {
    for (const dep of byId.get(id)?.implies || []) {
      if (!(dep in why)) {
        add(dep, `← ${byId.get(id).name}`);
        queue.push(dep);
      }
    }
  }

  const readmePath = tree.find((f) => /^readme(\.\w+)?$/i.test(f.path))?.path;
  const readme = readmePath ? describe(await read(readmePath).catch(() => null)) : '';
  return { langs, techs: Object.keys(why), why, readme };
}
