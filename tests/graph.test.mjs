import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('grafo: ninguna propiedad pisa un método', () => {
  // Un temporizador guardado en `this.rest` dejó los filtros sin funcionar en los equipos lentos.
  const code = readFileSync(new URL('../js/graph.js', import.meta.url), 'utf8');
  const methods = new Set([...code.matchAll(/^ {2}(?:async )?(\w+)\([^)]*\) \{$/gm)].map((m) => m[1]));
  assert.ok(methods.has('rest') && methods.has('hold'));
  const written = [...code.matchAll(/\bthis\.(\w+) (?:\|\|)?= /g)].map((m) => m[1]);
  assert.deepEqual(written.filter((name) => methods.has(name)), []);
});
