// Diálogo de la oferta de trabajo o el CV. Todo ocurre en el navegador.
// Se descarga aparte, después de pintar el grafo. Los textos se los pasa main.js.
import { scanTechs } from './core/catalog.js';
import { scanProjects, techsOf } from './core/cv.js';

const $ = (id) => document.getElementById(id);

/** Avanza en trozos de unos 5 ms para no parar la página. Devuelve null si `alive` deja de cumplirse. */
async function spread(scan, alive) {
  for (;;) {
    const end = performance.now() + 5;
    while (performance.now() < end) {
      const { done, value } = scan.next();
      if (done) return value;
    }
    await new Promise((r) => setTimeout(r));
    if (!alive()) return null;
  }
}

const vendor = (file) => new URL(`vendor/pdfjs/${file}`, document.baseURI).href;

async function pdfText(file) {
  // pdf.js pesa casi 2 MB: solo se descarga si alguien sube un PDF.
  const pdfjs = await import(vendor('pdf.min.mjs'));
  pdfjs.GlobalWorkerOptions.workerSrc = vendor('pdf.worker.min.mjs');
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  try {
    const doc = await task.promise;
    const pages = [];
    for (let i = 1; i <= Math.min(doc.numPages, 20); i++) {
      const { items } = await (await doc.getPage(i)).getTextContent();
      pages.push(items.map((it) => it.str + (it.hasEOL ? '\n' : '')).join(''));
    }
    return pages.join('\n');
  } finally {
    task.destroy();
  }
}

export function setupOffer({ onApply, projects, has, t, name }) {
  const dialog = $('offer');
  const text = $('offer-text');
  const msg = $('offer-msg');
  const go = $('offer-go');
  const file = $('offer-file');
  let found = []; // tecnologías
  let named = []; // proyectos que cita el texto
  let dropped = new Set(); // lo descartado de las dos listas

  const say = (s, bad = false) => {
    msg.textContent = s;
    msg.classList.toggle('bad', bad);
  };

  const kept = () => ({ techs: found.filter((id) => !dropped.has(id)), list: named.filter((p) => !dropped.has(p.id)) });

  /** Una frase y sus botones, que se pueden descartar. */
  function group(title, items) {
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = title;
    const chips = document.createElement('div');
    chips.className = 'chips';
    for (const { id, label, miss } of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = label;
      b.dataset.id = id;
      b.setAttribute('aria-pressed', String(!dropped.has(id)));
      if (miss) b.classList.add('miss');
      b.addEventListener('click', () => {
        dropped.has(id) ? dropped.delete(id) : dropped.add(id);
        render();
        $('offer-found').querySelector(`[data-id="${CSS.escape(id)}"]`)?.focus();
      });
      chips.append(b);
    }
    return [p, chips];
  }

  function render() {
    const box = $('offer-found');
    box.replaceChildren();
    const { techs, list } = kept();
    go.textContent = t('offer_go', list.length || techs.length);
    go.disabled = !list.length && !techs.length;
    text.placeholder = t('offer_ph');
    if (!text.value.trim()) return;
    if (named.length) box.append(...group(t('offer_projects'), named.map((p) => ({ id: p.id, label: p.name }))));
    if (found.length || !named.length) box.append(...group(t(found.length ? 'offer_found' : 'offer_none'), found.map((id) => ({ id, label: name(id), miss: !has(id) }))));
  }

  let turn = 0;
  let pending = Promise.resolve(); // el análisis en curso
  async function analyse() {
    const mine = ++turn; // si el texto cambia a medias, este análisis se abandona
    const alive = () => mine === turn;
    const techs = await spread(scanTechs(text.value), alive);
    const list = techs && (await spread(scanProjects(text.value, projects()), alive));
    if (!list) return;
    found = techs;
    named = list;
    render();
  }
  const update = () => (pending = analyse());

  async function take(f) {
    if (!f) return;
    say(t('reading'));
    try {
      if (f.size > 15e6) throw new Error('demasiado grande');
      const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
      if (!isPdf && !/^text\//.test(f.type) && !/\.(txt|md)$/i.test(f.name)) throw new Error('formato');
      const content = isPdf ? await pdfText(f) : await f.text();
      if (!content.trim()) return say(t('read_empty'), true);
      text.value = content.trim();
      dropped = new Set();
      say(t('read_ok', f.name));
      update();
    } catch (e) {
      console.warn('No se pudo leer el archivo:', e);
      say(t('read_bad'), true);
    }
  }

  text.addEventListener('input', () => {
    say('');
    update();
  });
  $('offer-pick').addEventListener('click', () => file.click());
  file.addEventListener('change', () => {
    take(file.files[0]);
    file.value = '';
  });
  dialog.addEventListener('dragover', (e) => e.preventDefault());
  dialog.addEventListener('drop', (e) => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    take(e.dataTransfer.files[0]);
  });
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
  go.addEventListener('click', async () => {
    await pending;
    if (go.disabled || !dialog.open) return;
    dialog.close();
    const { techs, list } = kept();
    onApply(list.length ? techsOf(list, techs) : techs, list.map((p) => p.name));
  });

  return {
    open() {
      render();
      dialog.showModal();
      text.focus();
      if (!text.value) setTimeout(update); // deja preparada la búsqueda mientras se pega el texto
    },
    render,
  };
}
