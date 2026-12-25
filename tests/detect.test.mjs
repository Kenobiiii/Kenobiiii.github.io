import test from 'node:test';
import assert from 'node:assert/strict';
import { describe, detect, languagesOf, pickFiles } from '../js/core/detect.js';

const run = (files) =>
  detect({
    tree: Object.entries(files).map(([path, v]) => ({ path, size: typeof v === 'number' ? v : v.length })),
    read: async (p) => (typeof files[p] === 'string' ? files[p] : null),
  });

test('MLX copiada en el repo no añade C++ ni Python', async () => {
  const r = await run({ 'src/main.c': 9000, 'include/so_long.h': '#include "MLX42/MLX42.h"', 'MLX42/src/x.cpp': 90000, 'MLX42/tools/gen.py': 50000, 'MLX42/CMakeLists.txt': 100 });
  assert.deepEqual(r.langs.map((l) => l.id), ['c']);
  assert.ok(r.techs.includes('mlx'));
  for (const t of ['cpp', 'python', 'cmake']) assert.ok(!r.techs.includes(t), t);
});

test('infraestructura tipo inception', async () => {
  const r = await run({
    'srcs/docker-compose.yml': 'services:\n  db:\n    build: x\n',
    'srcs/requirements/mariadb/Dockerfile': 'FROM debian:bookworm\n# mysql-server no se usa\nRUN apt-get update && apt-get install -y \\\n  mariadb-server\n',
    'srcs/requirements/nginx/Dockerfile': 'FROM debian:bookworm\nRUN apt-get install -y nginx openssl && rm -rf /x\n',
    'tools/script.sh': 'wp core download',
  });
  for (const t of ['mariadb', 'sql', 'nginx', 'tls', 'docker', 'compose', 'linux', 'wordpress', 'php', 'shell']) assert.ok(r.techs.includes(t), t);
  assert.ok(!r.techs.includes('mysql'));
});

test('dependencias de Python y npm', async () => {
  const r = await run({
    'a.py': 'import sqlite3\nfrom fastapi import FastAPI\n',
    'pyproject.toml': '[project]\nname = "x"\ndependencies = [\n    "sqlmodel>=0.0.50",\n    "litellm==1.0",\n]\ntesting = ["pytest>=8"]\n',
    'app/package.json': '{"dependencies":{"expo":"1"},"devDependencies":{"jest":"1"}}',
  });
  for (const t of ['fastapi', 'rest', 'sqlite', 'sqlalchemy', 'llm', 'pytest', 'expo', 'react-native', 'react', 'jest']) assert.ok(r.techs.includes(t), t);
});

test('cabeceras de C: hilos y sockets', async () => {
  const r = await run({ 'src/philo.h': '# include <pthread.h>\n#include <sys/socket.h>\n', 'src/main.c': 100 });
  assert.ok(r.techs.includes('threads') && r.techs.includes('sockets'));
});

test('umbral de lenguajes y .h en proyectos C++', () => {
  assert.deepEqual(languagesOf([{ path: 'a.py', size: 1000 }, { path: 'x.sh', size: 5 }]).map((l) => l.id), ['python']);
  assert.deepEqual(languagesOf([{ path: 'a.cpp', size: 10 }, { path: 'a.h', size: 10 }]).map((l) => l.id), ['cpp']);
});

test('repo vacío y límite de lecturas', async () => {
  assert.deepEqual((await run({})).techs, []);
  const many = Array.from({ length: 300 }, (_, i) => ({ path: `d${i}/a.py`, size: 9 }));
  assert.ok(pickFiles(many).length <= 28);
});

test('descripción a partir del README', () => {
  assert.equal(describe('# Hola\n\n*Part of the 42 curriculum by x.*\n\n## Qué es\n\nUn **servidor** de [IRC](http://x) escrito desde cero.\n'), 'Un servidor de IRC escrito desde cero.');
  assert.equal(describe('<h1>Pipex</h1>\n<div><p>Este proyecto recrea el uso de la pipe.</p></div>'), 'Este proyecto recrea el uso de la pipe.');
  assert.equal(describe(null), '');
});
