import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { config } from '../config.js';
import { findProjects, techsOf } from '../js/core/cv.js';
import { arrange } from '../js/core/match.js';
import { withOverrides } from '../js/core/overrides.js';

const projects = JSON.parse(readFileSync(new URL('../data/projects.json', import.meta.url))).projects.map((p) => withOverrides(p, config));
const found = (text) => findProjects(text, projects).map((p) => p.name);

test('cv: reconoce los proyectos aunque se citen con otro nombre, en su orden', () => {
  assert.deepEqual(found('Servidor IRC | C++98, sockets\nInception | Docker\nMinishell | C, API POSIX'), ['ft_irc', 'inception', 'Minishell']);
  assert.deepEqual(found('Log-Agent: SSH logs\nIRC Server | C++98\nPhilosophers, push swap and ft_printf'), ['Log-Agent', 'ft_irc', 'Philosopher', 'Push_swap', 'printf']);
  assert.deepEqual(found('Stockholm: ransomware educativo en Python. C++ Modules, so_long'), ['Stockholm', 'cpp', 'So_long']);
});

test('cv: las palabras corrientes no cuentan como proyectos', () => {
  assert.deepEqual(found('Backend developer in Stockholm, Sweden. C++, C, printf debugging. So long as you know Docker. Growing since inception. github.com/Kenobiiii'), []);
  assert.deepEqual(findProjects('Docker y web', [{ name: 'docker', techs: [] }, { name: 'web', techs: [] }]), []);
});

test('cv: el centro son los proyectos citados y las tecnologías, las que usan', () => {
  const list = findProjects('Minishell e Inception', projects);
  assert.deepEqual(techsOf(list, ['c', 'splunk', 'docker', 'react']), ['c', 'docker']);
  assert.ok(techsOf(list, []).includes('nginx'));
  const r = arrange(projects, ['c', 'docker'], 'cv', ['Minishell', 'inception', 'no-existe']);
  assert.deepEqual(r.center.map((m) => m.project.name), ['Minishell', 'inception']);
  assert.equal(r.sides.length, 0);
});
