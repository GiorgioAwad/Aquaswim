import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render as hero } from '../../src/render/sections/hero.js';
import { render as stats } from '../../src/render/sections/stats.js';
import { render as programs } from '../../src/render/sections/programs.js';
import { render as signup } from '../../src/render/sections/signup.js';
import { loadSite, section } from '../helpers.js';

const ctxFor = (content, nextAnchor = null) => ({ content, nextAnchor });

test('portada: título en dos líneas, imagen como propiedad CSS y botones', () => {
  const content = loadSite();
  const html = hero(section(content, 'hero'), ctxFor(content, { id: 'programas', label: 'Servicios' }));
  assert.ok(html.includes('<section class="hero" id="inicio" aria-labelledby="hero-title" style="--hero-image: url(&#39;/media/method.webp&#39;)">'));
  assert.ok(html.includes('<h1 id="hero-title"><span class="line"><i>Haz del agua</i></span><span class="line"><i class="accent">tu mejor versión</i></span></h1>'));
  assert.ok(html.includes('<p class="hero-lead">Formación acuática con propósito<br />y alto rendimiento.</p>'));
  assert.ok(html.includes('<a class="button" href="#programas">Conoce nuestros programas <svg'));
  assert.ok(html.includes('<a class="scroll-cue" href="#programas" aria-label="Ver servicios"><span></span></a>'));
});

test('portada: sin sección siguiente no hay indicador de scroll y el texto se escapa', () => {
  const content = loadSite();
  const data = section(content, 'hero');
  data.titleLine1 = '<script>x</script>';
  const html = hero(data, ctxFor(content));
  assert.ok(!html.includes('scroll-cue'));
  assert.ok(html.includes('&lt;script&gt;x&lt;/script&gt;'));
});

test('cifras: los números se animan con formato colombiano y los textos no', () => {
  const content = loadSite();
  const html = stats(section(content, 'stats'), ctxFor(content));
  assert.ok(html.includes('<strong data-count="2500" data-prefix="+">+2.500</strong><span>Deportistas formados</span>'));
  assert.ok(html.includes('<strong>Alto</strong><span>Rendimiento</span>'));
  assert.equal((html.match(/<article class="stat">/g) || []).length, 4);
});

test('programas: tarjetas, cantidad para el CSS y enlace accesible al formulario', () => {
  const content = loadSite();
  const html = programs(section(content, 'programs'), ctxFor(content));
  assert.ok(html.includes('<div class="program-grid" data-cards="5" style="--count: 5">'));
  assert.ok(html.includes('<h2 id="programs-title" class="reveal">Conoce nuestros <span>programas</span></h2>'));
  assert.ok(html.includes('<div class="program-icon" aria-hidden="true"><svg><use href="#icon-program-kids" /></svg></div>'));
  assert.ok(html.includes('aria-label="Abrir formulario oficial de Natación niños"><span>Inscribir a un niño</span><svg'));
  assert.equal((html.match(/class="program-card reveal"/g) || []).length, 5);
});

test('inscripciones: el selector sale de los programas, aunque la sección esté oculta', () => {
  const content = loadSite();
  section(content, 'programs').visible = false;
  const html = signup(section(content, 'signup'), ctxFor(content));
  assert.ok(html.includes('<option value="">Selecciona una opción</option><option value="https://docs.google.com/forms/d/e/1FAIpQLSfQHjmpNgeQgOxL-Nw79f7SA0ZZTVDy8vX3tlBLROB5pbmSCw/viewform?usp=publish-editor">Natación niños</option>'));
  assert.equal((html.match(/<option /g) || []).length, 6);
  assert.ok(html.includes('<h2 id="signup-title">Da el primer paso<br />hacia <span>tu mejor versión</span></h2>'));
  assert.ok(html.includes('<span>¿Tienes dudas? <strong>Habla con Aquaswim por WhatsApp</strong></span>'));
});
