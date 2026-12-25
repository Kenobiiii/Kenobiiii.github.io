// Lo primero que se ejecuta. En la web publicada va al principio de la página, con las posiciones ya
// calculadas, y dibuja el grafo sin esperar a que llegue el resto.
import { Graph } from './graph.js';
import { layout3d } from './layouts.js';

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const small = matchMedia('(max-width: 860px)');
export const graph = new Graph(document.getElementById('graph'), { reduced });
globalThis.__graph = graph; // para medir desde la consola

const inline = document.getElementById('first-data');
const data = inline && JSON.parse(inline.textContent);
/** Posiciones de la vista 3D, o null en local. */
export const positions = data && new Map(data.nodes.map(([id, , , , ...xyz]) => [id, xyz]));

// Con filtros en la dirección se ve otra vista: de esa se encarga main.js.
if (data && !location.hash) {
  // El panel izquierdo aún no existe: estos son sus anchos en style.css, más el margen.
  const l = small.matches ? 0 : innerWidth > 1100 ? 284 : 264;
  graph.setInset({ l, r: 0, t: small.matches ? 52 : 0, b: 0 });
  graph.setData(
    data.nodes.map(([id, kind, color, r]) => ({ id, kind, color, r })),
    data.links.map(([a, b, me]) => ({ a: data.nodes[a][0], b: data.nodes[b][0], ...(me && { kind: 'me' }) })),
  );
  graph.arrange(layout3d(positions, graph.box), { solid: true, look: () => ({ a: 1 }) });
}
