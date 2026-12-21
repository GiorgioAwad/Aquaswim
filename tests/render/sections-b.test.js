import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render as institutional } from '../../src/render/sections/institutional.js';
import { render as method } from '../../src/render/sections/method.js';
import { render as team } from '../../src/render/sections/team.js';
import { render as reels } from '../../src/render/sections/reels.js';
import { render as resources } from '../../src/render/sections/resources.js';
import { render as location } from '../../src/render/sections/location.js';
import { loadSite, section } from '../helpers.js';

const run = (renderer, type, mutate = () => {}) => {
  const content = loadSite();
  mutate(content);
  return renderer(section(content, type), { content, nextAnchor: null });
};

test('quiénes somos: identidad numerada, párrafos, valores con acento, objetivos y reconocimientos', () => {
  const html = run(institutional, 'institutional');
  assert.ok(html.includes('<h2 id="institutional-title" class="reveal">Formamos deportistas<br /><span>con calidad humana</span></h2>'));
  assert.ok(html.includes('<span class="identity-index">02</span>'));
  assert.ok(html.includes('<p>Nuestro compromiso es desarrollar las capacidades físicas, técnicas y humanas de cada persona.</p>'));
  assert.ok(html.includes('<div class="value-entry reveal"><dt>Pasión <span>por el deporte</span></dt><dd>El deporte transforma y nos hace crecer.</dd></div>'));
  assert.ok(html.includes('<div class="value-entry reveal"><dt>Compromiso</dt>'));
  assert.ok(html.includes('<summary><span><small>Objetivo general</small>Procesos deportivos con proyección y propósito</span>'));
  assert.equal((html.match(/<li>/g) || []).length, 5);
  assert.equal((html.match(/<i><\/i>/g) || []).length, 2);
});

test('metodología: imagen decorativa, enlace interno y cuatro principios', () => {
  const html = run(method, 'method');
  assert.ok(html.includes('<div class="method-scene" aria-hidden="true"><img src="/media/method.webp" alt="" loading="lazy" /></div>'));
  assert.ok(html.includes('<a class="text-link reveal" href="#institucional">Conoce nuestra filosofía <svg'));
  assert.equal((html.match(/class="method-principle reveal"/g) || []).length, 4);
});

test('equipo: foto, cita y compromisos', () => {
  const html = run(team, 'team');
  assert.ok(html.includes('<img src="/media/team.webp" alt="Entrenadora de Aquaswim sonriendo junto a la piscina" loading="lazy" />'));
  assert.ok(html.includes('<blockquote class="coach-statement reveal"><p>Creemos en el potencial'));
  assert.equal((html.match(/<li>/g) || []).length, 3);
});

test('reels: botón con código y título, y enlace a Instagram desde los ajustes', () => {
  const html = run(reels, 'reels');
  assert.ok(html.includes('<button class="reel-trigger" type="button" data-reel="DbUTPzYRWLS" data-reel-title="Serie de la mañana" aria-label="Reproducir video: Serie de la mañana">'));
  assert.ok(html.includes('<span class="reel-copy"><small>Entrenamiento</small><strong>Serie de la mañana</strong></span>'));
  assert.ok(html.includes('<a class="text-link" href="https://www.instagram.com/cdaquaswim/" target="_blank" rel="noreferrer">Ver todo en Instagram <svg'));
});

test('reels: sin Instagram configurado no hay enlace "Ver todo"', () => {
  const html = run(reels, 'reels', (content) => { content.settings.social.instagram = ''; });
  assert.ok(!html.includes('reel-footer'));
});

test('recursos: enlaces externos con antetítulo', () => {
  const html = run(resources, 'resources');
  assert.ok(html.includes('<span><small>Agenda</small>Calendario deportivo</span><svg'));
  assert.ok(html.includes('href="https://calendar.google.com/calendar/embed?ctz=America%2FBogota&amp;src='));
});

test('sede: dirección con salto de línea y mapa con la búsqueda codificada', () => {
  const html = run(location, 'location');
  assert.ok(html.includes('<h2 id="location-title">Medellín</h2>'));
  assert.ok(html.includes('<p>Complejo Acuático<br />Atanasio Girardot</p>'));
  assert.ok(html.includes('<iframe src="https://www.google.com/maps?q=Complejo%20Acu%C3%A1tico%20Atanasio%20Girardot%2C%20Medell%C3%ADn&amp;z=16&amp;output=embed" title="Mapa: Complejo Acuático Atanasio Girardot, Medellín"'));
  assert.ok(html.includes('data-parallax="0.1"'));
});
