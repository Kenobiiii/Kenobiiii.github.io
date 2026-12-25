const es = {
  search: 'Buscar',
  offer: 'Comparar una oferta',
  techs: 'Tecnologías',
  clear: 'Quitar filtros',
  hint: 'Elige una o varias. Los proyectos que las usan todas van al centro.',
  view: 'Vista',
  v_match: 'Coincidencias',
  v_radial: 'Radial',
  v_flat: 'Plano',
  v_list: 'Lista',
  auto: 'Rotación automática',
  fit: 'Encuadrar todo',
  hide: 'Ocultar panel (H)',
  show: 'Mostrar panel',
  close: 'Cerrar',
  back: 'Volver a la lista',
  other_lang: 'Switch to English',
  graph: 'Grafo de proyectos y tecnologías. La vista Lista muestra lo mismo en texto.',
  cat: { lang: 'Lenguajes', web: 'Web y backend', mobile: 'Móvil', data: 'Datos', infra: 'Infraestructura', ai: 'IA', lib: 'Librerías', tool: 'Herramientas', concept: 'Conceptos' },
  status: (p, t) => `${p} proyectos · ${t} tecnologías`,
  st_loading: 'Consultando GitHub…',
  st_live: 'Al día con GitHub',
  st_old: (d) => `GitHub no responde. Datos del ${d}`,
  st_none: 'No se han podido cargar los proyectos. Prueba a recargar en unos minutos.',
  nothing: 'Sin resultados',
  project: 'Proyecto',
  all_projects: 'Todos los proyectos',
  results: 'Proyectos que encajan',
  offer_results: 'Encaje con la oferta',
  all_of: 'Con todo',
  best: 'Mejor encaje',
  only: (x) => `Solo ${x}`,
  some: (x) => `Con ${x}`,
  zone_none: 'Ninguno con todo',
  none_all: 'Ningún proyecto las usa todas a la vez.',
  none_offer: 'Ningún proyecto público usa estas tecnologías.',
  missing: 'Sin proyecto público',
  met: (n, t) => `${n} de ${t}`,
  met_near: (n) => (n === 1 ? '1 relacionada' : `${n} relacionadas`),
  near: (h, w) => `${h}, similar a ${w}`,
  bar_offer: (c, n) => [`${c}`, c === 1 ? ' proyecto con mejor encaje' : ' proyectos con mejor encaje', `${n} parciales`],
  open: 'Ver en GitHub',
  demo: 'Abrir web',
  languages: 'Lenguajes',
  updated: 'Actualizado',
  created: 'Creado',
  stars: 'Estrellas',
  similar: 'Proyectos parecidos',
  no_desc: 'Sin descripción.',
  no_tech: 'Todavía no se ha detectado ninguna tecnología.',
  offer_help: 'Pega el texto de la oferta o una lista de tecnologías.',
  offer_ph: 'Buscamos backend con Python, MariaDB y Docker…',
  offer_file: 'Subir PDF o TXT',
  offer_privacy: 'Se analiza en tu navegador. No se envía a ningún sitio.',
  offer_none: 'No reconozco ninguna tecnología en este texto.',
  offer_found: 'Tecnologías reconocidas. Pulsa una para descartarla.',
  offer_go: (n) => (n ? `Ver proyectos (${n})` : 'Ver proyectos'),
  reading: 'Leyendo el archivo…',
  read_ok: (f) => `Leído: ${f}`,
  read_empty: 'El PDF no contiene texto (puede ser un escaneo). Pega el texto a mano.',
  read_bad: 'No se ha podido leer el archivo. Prueba con otro PDF o TXT, o pega el texto.',
};

const en = {
  search: 'Search',
  offer: 'Compare a job offer',
  techs: 'Technologies',
  clear: 'Clear filters',
  hint: 'Pick one or more. Projects that use all of them move to the centre.',
  view: 'View',
  v_match: 'Matches',
  v_radial: 'Radial',
  v_flat: 'Flat',
  v_list: 'List',
  auto: 'Auto-rotate',
  fit: 'Fit to screen',
  hide: 'Hide panel (H)',
  show: 'Show panel',
  close: 'Close',
  back: 'Back to the list',
  other_lang: 'Cambiar a español',
  graph: 'Graph of projects and technologies. The List view shows the same as text.',
  cat: { lang: 'Languages', web: 'Web and backend', mobile: 'Mobile', data: 'Data', infra: 'Infrastructure', ai: 'AI', lib: 'Libraries', tool: 'Tools', concept: 'Concepts' },
  status: (p, t) => `${p} projects · ${t} technologies`,
  st_loading: 'Checking GitHub…',
  st_live: 'Up to date with GitHub',
  st_old: (d) => `GitHub is not responding. Data from ${d}`,
  st_none: 'The projects could not be loaded. Try reloading in a few minutes.',
  nothing: 'No results',
  project: 'Project',
  all_projects: 'All projects',
  results: 'Matching projects',
  offer_results: 'Match with the job offer',
  all_of: 'With all of them',
  best: 'Best match',
  only: (x) => `Only ${x}`,
  some: (x) => `With ${x}`,
  zone_none: 'None with all',
  none_all: 'No project uses all of them together.',
  none_offer: 'No public project uses these technologies.',
  missing: 'No public project',
  met: (n, t) => `${n} of ${t}`,
  met_near: (n) => `${n} related`,
  near: (h, w) => `${h}, similar to ${w}`,
  bar_offer: (c, n) => [`${c}`, c === 1 ? ' best-matching project' : ' best-matching projects', `${n} partial`],
  open: 'View on GitHub',
  demo: 'Open website',
  languages: 'Languages',
  updated: 'Updated',
  created: 'Created',
  stars: 'Stars',
  similar: 'Similar projects',
  no_desc: 'No description.',
  no_tech: 'No technology detected yet.',
  offer_help: 'Paste the job offer or a list of technologies.',
  offer_ph: 'Looking for a backend developer with Python, MariaDB and Docker…',
  offer_file: 'Upload PDF or TXT',
  offer_privacy: 'Analysed in your browser. Nothing is sent anywhere.',
  offer_none: 'No known technology found in this text.',
  offer_found: 'Technologies found. Click one to discard it.',
  offer_go: (n) => (n ? `Show projects (${n})` : 'Show projects'),
  reading: 'Reading the file…',
  read_ok: (f) => `Read: ${f}`,
  read_empty: 'This PDF has no text (it may be a scan). Paste the text instead.',
  read_bad: 'The file could not be read. Try another PDF or TXT, or paste the text.',
};

const dict = { es, en };
const saved = (() => {
  try {
    return localStorage.getItem('portfolio-lang');
  } catch {
    return null;
  }
})();
export let lang = dict[saved] ? saved : /^(es|ca|gl|eu)/i.test(navigator.language) ? 'es' : 'en';

export const t = (key, ...args) => {
  const v = dict[lang][key];
  return typeof v === 'function' ? v(...args) : v;
};

export function setLang(l) {
  lang = l;
  try {
    localStorage.setItem('portfolio-lang', l);
  } catch {
    // Modo privado: no se recuerda.
  }
}

export const date = (iso) => new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' });
