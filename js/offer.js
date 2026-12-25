// Diálogo de la oferta de trabajo. Todo ocurre en el navegador.
// Se descarga aparte, después de pintar el grafo. Los textos se los pasa main.js.
import { findTechs } from './core/catalog.js';

const $ = (id) => document.getElementById(id);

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

export function setupOffer({ onApply, has, t, name }) {
  const dialog = $('offer');
  const text = $('offer-text');
  const msg = $('offer-msg');
  const go = $('offer-go');
  const file = $('offer-file');
  let found = [];
  let dropped = new Set();

  const say = (s, bad = false) => {
    msg.textContent = s;
    msg.classList.toggle('bad', bad);
  };

  function render() {
    const box = $('offer-found');
    box.replaceChildren();
    const chosen = found.filter((id) => !dropped.has(id));
    go.textContent = t('offer_go', chosen.length);
    go.disabled = !chosen.length;
    text.placeholder = t('offer_ph');
    if (!text.value.trim()) return;
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = t(found.length ? 'offer_found' : 'offer_none');
    const chips = document.createElement('div');
    chips.className = 'chips';
    for (const id of found) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = name(id);
      b.setAttribute('aria-pressed', String(!dropped.has(id)));
      if (!has(id)) b.classList.add('miss');
      b.addEventListener('click', () => {
        dropped.has(id) ? dropped.delete(id) : dropped.add(id);
        const i = found.indexOf(id);
        render();
        $('offer-found').querySelectorAll('button')[i]?.focus();
      });
      chips.append(b);
    }
    box.append(p, chips);
  }

  const update = () => {
    found = findTechs(text.value);
    render();
  };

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
  go.addEventListener('click', () => {
    dialog.close();
    onApply(found.filter((id) => !dropped.has(id)));
  });

  return {
    open() {
      render();
      dialog.showModal();
      text.focus();
    },
    render,
  };
}
