// Color y tamaño de cada nodo. Lo usan la web y la publicación, que prepara el primer dibujo.
import { byId } from './catalog.js';

export const COLORS = {
  c: '#7aa2f7', cpp: '#f7768e', python: '#ffd166', typescript: '#4cc2ff', javascript: '#f4e04d', shell: '#9ece6a',
  html: '#ff8f5a', css: '#b48cff', rust: '#e0956b', go: '#5ad7e6', php: '#a5a3f0', java: '#e8a14f',
};
const CAT_COLORS = {
  lang: '#8fb4c4', web: '#38bdf8', mobile: '#c084fc', data: '#f472b6', infra: '#34d399', ai: '#fbbf24', lib: '#94a3b8', tool: '#7c8b99', concept: '#e2a3a3',
};
export const projectColor = (p) => COLORS[p.langs[0]?.id] || '#c5d3d8';

/** node: de structure(); counts: proyectos por tecnología. */
export function look(node, counts) {
  if (node.kind === 'me') return { color: '#ffffff', r: 6.5 };
  if (node.kind === 'project') return { color: projectColor(node.project), r: 5.5 };
  return { color: CAT_COLORS[byId.get(node.tech).cat], r: 2.6 + Math.min(2.4, Math.sqrt(counts.get(node.tech) || 0) * 0.6) };
}
