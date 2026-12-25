import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, findTechs } from '../js/core/catalog.js';
import { arrange, related } from '../js/core/match.js';

const has = (text, ...ids) => ids.forEach((id) => assert.ok(findTechs(text).includes(id), `«${text}» debería dar ${id}: ${findTechs(text)}`));
const not = (text, ...ids) => ids.forEach((id) => assert.ok(!findTechs(text).includes(id), `«${text}» no debería dar ${id}`));

test('identificadores únicos e implicaciones válidas', () => {
  const ids = catalog.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const t of catalog) for (const i of t.implies || []) assert.ok(ids.includes(i), i);
});

test('distingue C, C++ y C#', () => {
  has('Experiencia en C y Python', 'c', 'python');
  has('C, C++, Rust', 'c', 'cpp', 'rust');
  has('C/C++ developer', 'c', 'cpp');
  has('Programación en C.', 'c');
  has('- C\n- Python', 'c', 'python');
  has('Lenguaje C', 'c');
  not('Desarrollador C++ senior', 'c');
  not('Desarrollador C#', 'c');
  not('Dirección: C. Mayor 3', 'c');
  not('Envía tu C.V.', 'c');
  not('Vitamin C supplements', 'c');
});

test('palabras corrientes no cuentan como tecnología', () => {
  not('Ready to go to market, let it go, R&D team', 'go', 'r');
  not('We react quickly and express ideas in a swift way', 'express', 'swift');
  not('Gestión de redes sociales', 'sockets');
  has('Backend en Go, Java o Kotlin', 'go', 'java', 'kotlin');
  not('JavaScript', 'java');
  not('React Native', 'react');
  not('Apache Kafka', 'apache');
});

test('oferta de ejemplo', () => {
  has('Buscamos backend con Python 3.11, FastAPI, MariaDB, Docker/Kubernetes, CI/CD y API REST', 'python', 'fastapi', 'mariadb', 'docker', 'kubernetes', 'cicd', 'rest');
  has('PostgreSQL, MySQL or Postgres', 'postgresql', 'mysql');
});

const P = (name, ...techs) => ({ name, techs });
const names = (l) => l.map((m) => m.project.name);

test('filtro: todas al centro, parciales por grupo', () => {
  const r = arrange([P('solo-c', 'c'), P('ambos', 'c', 'python'), P('solo-py', 'python'), P('nada', 'php')], ['c', 'python']);
  assert.deepEqual(names(r.center), ['ambos']);
  assert.deepEqual(r.sides.map((s) => [s.techs, names(s.items)]), [[['c'], ['solo-c']], [['python'], ['solo-py']]]);
  assert.deepEqual(names(r.rest), ['nada']);
});

test('filtro: sin coincidencia completa el centro queda vacío, y no usa parecidos', () => {
  const r = arrange([P('a', 'c'), P('b', 'mariadb')], ['c', 'mysql']);
  assert.equal(r.center.length, 0);
  assert.deepEqual(names(r.rest), ['b']);
});

test('oferta: MariaDB cuenta como relacionada con MySQL, por debajo de la exacta', () => {
  assert.ok(related('mysql', 'mariadb'));
  assert.ok(!related('mysql', 'python'));
  assert.ok(!related('docker', 'kubernetes'));
  const r = arrange([P('maria', 'mariadb'), P('my', 'mysql')], ['mysql'], 'offer');
  assert.deepEqual(names(r.center), ['my']);
  assert.deepEqual(r.sides[0].items[0].near, [{ want: 'mysql', have: 'mariadb' }]);
});

test('oferta: avisa de lo que no hay en ningún proyecto', () => {
  assert.deepEqual(arrange([P('a', 'python')], ['python', 'java'], 'offer').missing, ['java']);
});
