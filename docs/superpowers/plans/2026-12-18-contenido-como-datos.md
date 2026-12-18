# Contenido como datos — Plan de implementación (etapa 1 de 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que la landing se genere a partir de `content/site.json` mediante un render compartido, sin cambio visible en el sitio publicado.

**Architecture:** `content/site.json` es la fuente de verdad. `src/content/schema.js` describe y valida el contenido, y luego lo usarán el panel y el servidor. `src/render/` contiene funciones puras (sin DOM ni Node) que convierten el JSON en HTML. Un plugin de Vite (`order: 'post'` en `transformIndexHtml`) inyecta ese HTML en `index.html`, que queda como plantilla. El sitio sigue siendo estático.

**Tech Stack:** Vite 7.3, Node 22 (`node:test`), sharp y playwright-core (ya instalados). Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-18-panel-admin-design.md`, secciones 1, 2 y 9.

**Etapas:** esta es la 1. La 2 (API: usuarios, sesiones, publicación) y la 3 (panel `/admin`) tendrán planes propios, escritos sobre el código que deje esta etapa.

## Global Constraints

- Ninguna dependencia nueva en `package.json`.
- El render es puro: no usa `document`, `window`, `fs` ni `process`. Debe poder correr en el navegador y en Node.
- Ningún campo admite HTML. Todo texto pasa por `esc()` o `text()`.
- Los enlaces del contenido son `https://…` o un ancla `#id`. Las imágenes son rutas que cumplen `IMAGE_PATH`.
- Las imágenes de contenido viven en `public/media/` (se sirven sin hash como `/media/<nombre>`). Las del panel irán en `public/uploads/` (etapa 2).
- El sitio compilado debe verse igual que el actual. La única diferencia aceptada es el pie de página, que pierde el enlace "Valores" y reordena "Sede" y "Videos" según el orden de las secciones.
- Listas atadas al diseño, con tamaño fijo: cifras 4, identidad (misión y visión) 2, reconocimientos 3, principios de metodología 4. Programas de 3 a 6. Reels de 3 a 6 (si no es múltiplo de 3, advertencia).
- Textos de la interfaz, errores y comentarios en español. Commits en español, en imperativo, con la línea `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Se trabaja en la rama `panel-admin`. No se hace push a `main`: un push ahí publica el sitio.

## Estructura de archivos

| Archivo | Responsabilidad |
|---|---|
| `content/site.json` | Todo el contenido del sitio |
| `src/content/schema.js` | Definición de secciones y campos (`SECTION_TYPES`, `SETTINGS_FIELDS`) y `validateContent()` |
| `src/render/escape.js` | `esc`, `text`, `paragraphs` |
| `src/render/parts.js` | Piezas compartidas: `heading`, `arrow`, `linkAttrs`, `navItems`, `whatsappUrl`, `findSection`, `sectionId`, `formatNumber` |
| `src/render/icons.js` | SVG del logo y de las cifras |
| `src/render/head.js` | Metadatos SEO y JSON-LD |
| `src/render/chrome.js` | Encabezado, pie, botón flotante de WhatsApp, diálogo de reels |
| `src/render/sections/*.js` | Una función por tipo de sección |
| `src/render/index.js` | `renderPage(content) → { head, body }` |
| `vite-plugin-content.js` | Inyección en `index.html`, recarga en desarrollo, `lastmod` del sitemap |
| `vite.config.js` | Registra el plugin |
| `scripts/visual-diff.mjs` | Captura por secciones y comparación por píxeles |
| `tests/**` | Pruebas con `node:test` |

---

### Task 1: Línea base visual

Captura el sitio actual por secciones antes de tocar nada. Esas capturas son la referencia para la migración (Task 7).

**Files:**
- Create: `scripts/visual-diff.mjs`
- Modify: `package.json` (scripts), `.gitignore`

**Interfaces:**
- Produces: `node scripts/visual-diff.mjs capture <dir>` y `node scripts/visual-diff.mjs compare <baseDir> <newDir> [--allow a,b]`. Archivos `<viewport>-<sección>.png`, con viewport `desktop` o `mobile` y sección de la lista `SECTIONS`.

- [ ] **Step 1: Crear `scripts/visual-diff.mjs`**

```js
/*
  Regresión visual por secciones.

  capture <dir>: no compila; sirve el dist/ existente con vite preview, recorre la página
  para disparar el reveal y los contadores, congela animaciones y guarda una
  captura por sección en escritorio y celular.

  compare <base> <nuevo> [--allow footer,otra]: compara píxel a píxel. Falla si
  una sección no permitida difiere en más de 0,2 % de sus píxeles o cambia de
  tamaño. Deja diff-<archivo>.png en <nuevo> para cada sección distinta.
*/
import { mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const HOST = '127.0.0.1';
const PORT = 4174;
const THRESHOLD = 0.002;

const VIEWPORTS = [
  { name: 'desktop', viewport: { width: 1440, height: 1000 } },
  { name: 'mobile', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
];

const SECTIONS = [
  ['header', '.site-header'],
  ['hero', '.hero'],
  ['stats', '.stats-wrap'],
  ['programs', '.programs'],
  ['institutional', '.institutional'],
  ['method', '.method'],
  ['team', '.coach-section'],
  ['reels', '.reels'],
  ['resources', '.official-resources'],
  ['location', '.location'],
  ['signup', '.signup'],
  ['footer', '.site-footer']
];

const FREEZE = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }';

async function capture(dir) {
  mkdirSync(dir, { recursive: true });
  const server = await preview({ preview: { host: HOST, port: PORT, strictPort: true }, logLevel: 'silent' });
  const browser = await chromium.launch({ headless: true, executablePath: CHROME });
  try {
    for (const { name, viewport, isMobile = false, hasTouch = false } of VIEWPORTS) {
      const context = await browser.newContext({ viewport, isMobile, hasTouch, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const page = await context.newPage();
      // Instagram y el mapa embebido dependen de la red de terceros.
      await page.route(/instagram\.com|google\.com\/maps/, (route) => route.abort());
      await page.goto(`http://${HOST}:${PORT}/`, { waitUntil: 'networkidle' });
      await page.addStyleTag({ content: FREEZE });

      const height = await page.evaluate(() => document.body.scrollHeight);
      for (let y = 0; y < height; y += viewport.height / 2) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(120);
      }
      await page.waitForTimeout(1600);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);

      for (const [section, selector] of SECTIONS) {
        await page.locator(selector).first().screenshot({ path: join(dir, `${name}-${section}.png`) });
      }
      await context.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  console.log(`Capturas guardadas en ${dir}`);
}

const readRaw = (file) => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

async function compare(baseDir, newDir, allowed) {
  let failed = false;
  const files = readdirSync(baseDir).filter((file) => file.endsWith('.png'));
  for (const file of files) {
    const name = file.replace(/\.png$/, '');
    const section = name.split('-').slice(1).join('-');
    const tolerated = allowed.includes(section);
    const [a, b] = await Promise.all([readRaw(join(baseDir, file)), readRaw(join(newDir, file))]);

    if (a.info.width !== b.info.width || a.info.height !== b.info.height) {
      console.log(`${tolerated ? 'PERMITIDO' : 'FALLA'}  ${name}: tamaño ${a.info.width}x${a.info.height} → ${b.info.width}x${b.info.height}`);
      if (!tolerated) failed = true;
      continue;
    }

    let different = 0;
    const diff = Buffer.alloc(a.data.length);
    for (let i = 0; i < a.data.length; i += 4) {
      const changed = Math.abs(a.data[i] - b.data[i]) > 16
        || Math.abs(a.data[i + 1] - b.data[i + 1]) > 16
        || Math.abs(a.data[i + 2] - b.data[i + 2]) > 16;
      if (changed) {
        different += 1;
        diff[i] = 255; diff[i + 1] = 0; diff[i + 2] = 0;
      } else {
        const gray = ((b.data[i] + b.data[i + 1] + b.data[i + 2]) / 3) * 0.3;
        diff[i] = gray; diff[i + 1] = gray; diff[i + 2] = gray;
      }
      diff[i + 3] = 255;
    }

    const ratio = different / (a.data.length / 4);
    const ok = ratio <= THRESHOLD;
    if (!ok) {
      await sharp(diff, { raw: { width: b.info.width, height: b.info.height, channels: 4 } })
        .png()
        .toFile(join(newDir, `diff-${file}`));
    }
    console.log(`${ok ? 'OK' : tolerated ? 'PERMITIDO' : 'FALLA'}  ${name}: ${(ratio * 100).toFixed(3)} %`);
    if (!ok && !tolerated) failed = true;
  }
  if (failed) process.exit(1);
}

const [mode, ...args] = process.argv.slice(2);
if (mode === 'capture' && args[0]) {
  await capture(args[0]);
} else if (mode === 'compare' && args[0] && args[1]) {
  const allowAt = args.indexOf('--allow');
  const allowed = allowAt >= 0 ? args[allowAt + 1].split(',') : [];
  await compare(args[0], args[1], allowed);
} else {
  console.error('Uso: node scripts/visual-diff.mjs capture <dir> | compare <base> <nuevo> [--allow seccion,otra]');
  process.exit(2);
}
```

- [ ] **Step 2: Agregar los scripts a `package.json`**

En `"scripts"`, después de `"check:visual"`:

```json
    "visual:capture": "node scripts/visual-diff.mjs capture",
    "visual:compare": "node scripts/visual-diff.mjs compare",
```

- [ ] **Step 3: Ignorar las capturas**

Agregar al final de `.gitignore`:

```gitignore

# Capturas de regresión visual (se generan localmente)
tests/visual/
```

- [ ] **Step 4: Compilar el sitio actual y capturar la línea base**

Run: `npm run build && npm run visual:capture -- tests/visual/baseline`
Expected: `Capturas guardadas en tests/visual/baseline`, con 24 archivos PNG (12 secciones × 2 viewports).

- [ ] **Step 5: Comprobar que la comparación es estable**

Run: `npm run visual:capture -- tests/visual/control && npm run visual:compare -- tests/visual/baseline tests/visual/control`
Expected: las 24 líneas en `OK` con un porcentaje cercano a 0. Si alguna sección falla entre dos capturas del mismo build, la captura no es determinista. En ese caso, antes de seguir, aumentar las esperas del Step 1 o congelar el elemento que se mueve (abrir el `diff-*.png` para verlo).

- [ ] **Step 6: Commit**

```bash
git add scripts/visual-diff.mjs package.json .gitignore
git commit -m "Agrega la regresión visual por secciones

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Esquema y contenido

**Files:**
- Create: `src/content/schema.js`, `content/site.json`, `tests/helpers.js`, `tests/content/schema.test.js`
- Modify: `package.json` (`"type": "module"` y script `test`)

**Interfaces:**
- Produces:
  - `SECTION_TYPES: Record<type, { label: string, id: string | null, fields: Field[] }>`
  - `SETTINGS_FIELDS: Field[]`
  - `PROGRAM_ICONS`, `STAT_ICONS: Record<key, label>`
  - `IMAGE_PATH: RegExp`
  - `validateContent(content) → { errors: Issue[], warnings: Issue[] }`, con `Issue = { path: string, message: string }`. `path` usa puntos, por ejemplo `sections.2.items.0.name`.
  - `Field = { key, type: 'text'|'textarea'|'url'|'image'|'icon'|'boolean'|'group'|'list', label, required?, max?, pattern?, patternMessage?, recommend?: [min, max], options?, fields?, min?, itemLabel?, multipleOf? }`
  - `tests/helpers.js`: `loadSite()` devuelve una copia nueva de `content/site.json` y `section(content, type)` busca una sección.

- [ ] **Step 1: Marcar el paquete como ESM y agregar el script de pruebas**

En `package.json`, después de `"private": true,` agregar `"type": "module",`, y en `"scripts"` agregar:

```json
    "test": "node --test \"tests/**/*.test.js\"",
```

Los archivos del navegador (`script.js`, `motion.js`, `reels.js`) ya son módulos ES, así que no les afecta.

- [ ] **Step 2: Crear `content/site.json` con el contenido actual del sitio**

```json
{
  "settings": {
    "seo": {
      "title": "Clases de natación en Medellín para niños y adultos | Aquaswim",
      "description": "Clases de natación para niños desde los 4 años y adultos, natación artística, entrenamiento y rehabilitación deportiva en el Atanasio Girardot, Medellín.",
      "ogTitle": "Aquaswim | Clases de natación en Medellín",
      "ogDescription": "Natación para niños y adultos, natación artística, entrenamiento multifuncional y rehabilitación deportiva en el Complejo Acuático Atanasio Girardot.",
      "ogImage": "/og-image.jpg",
      "ogImageAlt": "Nadador entrenando bajo el agua en una piscina olímpica"
    },
    "organization": {
      "name": "Corporación Deportiva Aquaswim",
      "alternateName": "Aquaswim",
      "description": "Escuela de natación en Medellín: natación para niños y adultos, natación artística, entrenamiento multifuncional y rehabilitación deportiva.",
      "streetAddress": "Complejo Acuático Atanasio Girardot",
      "locality": "Medellín",
      "region": "Antioquia"
    },
    "contact": {
      "whatsappPhone": "573022808709",
      "phoneDisplay": "+57 302 280 8709",
      "whatsappMessage": "Hola Aquaswim, quiero información sobre sus programas.",
      "floatingLabel": "Escríbenos"
    },
    "social": {
      "facebook": "https://www.facebook.com/Corpdepaquaswim",
      "instagram": "https://www.instagram.com/cdaquaswim/",
      "youtube": "https://www.youtube.com/@Corporaci%C3%B3nAquaSwim"
    },
    "header": {
      "ctaLabel": "Inscríbete ahora",
      "ctaHref": "#inscripciones"
    },
    "footer": {
      "tagline": "Formación acuática con propósito.",
      "navTitle": "Explora",
      "socialTitle": "Síguenos",
      "legal": "Corporación Deportiva Aquaswim. Todos los derechos reservados."
    }
  },
  "sections": [
    {
      "type": "hero",
      "visible": true,
      "nav": { "label": "Inicio", "main": true, "footer": false },
      "eyebrow": "Corporación Deportiva Aquaswim",
      "titleLine1": "Haz del agua",
      "titleLine2": "tu mejor versión",
      "lead": "Formación acuática con propósito\ny alto rendimiento.",
      "image": "/media/method.webp",
      "primaryCta": { "label": "Conoce nuestros programas", "href": "#programas" },
      "secondaryCta": { "label": "Inscríbete ahora", "href": "#inscripciones" }
    },
    {
      "type": "stats",
      "visible": true,
      "items": [
        { "icon": "people", "prefix": "+", "value": "15", "label": "Años de experiencia" },
        { "icon": "waves", "prefix": "+", "value": "2500", "label": "Deportistas formados" },
        { "icon": "medal", "prefix": "", "value": "Alto", "label": "Rendimiento" },
        { "icon": "pin", "prefix": "", "value": "Medellín", "label": "Complejo Acuático Atanasio Girardot" }
      ]
    },
    {
      "type": "programs",
      "visible": true,
      "nav": { "label": "Servicios", "main": true, "footer": true },
      "eyebrow": "Un programa para cada objetivo",
      "title": "Conoce nuestros",
      "titleAccent": "programas",
      "titleBreak": false,
      "intro": "Procesos progresivos, acompañamiento experto y una comunidad que te impulsa dentro y fuera del agua.",
      "items": [
        {
          "name": "Natación niños",
          "tagline": "Desde los 4 años",
          "description": "Seguridad, diversión y aprendizaje progresivo.",
          "image": "/media/program-kids.webp",
          "imageAlt": "Niñas sonrientes con gorro y gafas en el borde de la piscina",
          "icon": "kids",
          "formUrl": "https://docs.google.com/forms/d/e/1FAIpQLSfQHjmpNgeQgOxL-Nw79f7SA0ZZTVDy8vX3tlBLROB5pbmSCw/viewform?usp=publish-editor",
          "actionLabel": "Inscribir a un niño"
        },
        {
          "name": "Natación adultos",
          "tagline": "Todos los niveles",
          "description": "Técnica, condición física y bienestar.",
          "image": "/media/program-adults.webp",
          "imageAlt": "Nadador adulto entrenando estilo mariposa",
          "icon": "swim",
          "formUrl": "https://docs.google.com/forms/d/e/1FAIpQLSeS8yr_xFl_tB-Cn6iIKMRSUle3pdku0fPc9z_RtjxTX-9RHg/viewform?usp=publish-editor",
          "actionLabel": "Inscribirme en adultos"
        },
        {
          "name": "Natación artística",
          "tagline": "Expresión y disciplina",
          "description": "Arte, técnica y confianza en cada movimiento.",
          "image": "/media/program-artistic.webp",
          "imageAlt": "Nadadora artística con los brazos extendidos en el agua",
          "icon": "artistic",
          "formUrl": "https://docs.google.com/forms/d/e/1FAIpQLSdbNz9ZYg-mKqBYkJLe9mXZ5_UXMh0H92kGr87lhD4JPuouaQ/viewform?usp=publish-editor",
          "actionLabel": "Inscribirme en artística"
        },
        {
          "name": "Entrenamiento multifuncional",
          "tagline": "Fuerza y bienestar",
          "description": "Movimiento, condición física y progreso integral.",
          "image": "/media/program-multifunctional.webp",
          "imageAlt": "Deportista de Aquaswim nadando en la piscina",
          "icon": "strength",
          "formUrl": "https://docs.google.com/forms/d/e/1FAIpQLScOZgaV-UEk_sgQAMfmQK0Pi7YY7PpqN0jUEQ5eqZXlp4iv4g/viewform?usp=header",
          "actionLabel": "Quiero entrenar"
        },
        {
          "name": "Rehabilitación deportiva",
          "tagline": "Acompañamiento experto",
          "description": "Recuperación funcional y retorno seguro.",
          "image": "/media/program-rehab.webp",
          "imageAlt": "Deportista realizando ejercicios con banda elástica junto a la piscina",
          "icon": "rehab",
          "formUrl": "https://docs.google.com/forms/d/e/1FAIpQLSeA0Dcd8V-3Nz3SHHkULzXIAqzvaQaK-7Jd-mVfZO8_oXRXOA/viewform?usp=publish-editor",
          "actionLabel": "Solicitar valoración"
        }
      ]
    },
    {
      "type": "institutional",
      "visible": true,
      "nav": { "label": "Quiénes somos", "main": true, "footer": true },
      "eyebrow": "Nuestra esencia",
      "title": "Formamos deportistas",
      "titleAccent": "con calidad humana",
      "titleBreak": true,
      "intro": "Somos una corporación deportiva enfocada en el desarrollo integral. Integramos conocimiento técnico, experiencia deportiva y acompañamiento personalizado para crear procesos de formación que impactan positivamente a las personas.",
      "identity": [
        {
          "eyebrow": "Nuestra misión",
          "title": "Experiencias seguras y personalizadas",
          "body": "Brindar servicios deportivos y de actividad física con altos estándares de calidad, mediante procesos de aprendizaje, entrenamiento y acompañamiento profesional en natación para niños y adultos, natación artística, entrenamiento multifuncional y rehabilitación deportiva.\n\nNuestro compromiso es desarrollar las capacidades físicas, técnicas y humanas de cada persona."
        },
        {
          "eyebrow": "Nuestra visión",
          "title": "Ser un referente en desarrollo deportivo",
          "body": "Consolidarnos como una Corporación Deportiva reconocida por la calidad de sus procesos, la formación integral de sus deportistas y la innovación en sus servicios de aprendizaje, entrenamiento y bienestar.\n\nConectar el rendimiento, la salud, el aprendizaje y el crecimiento personal."
        }
      ],
      "valuesTitle": "Valores",
      "valuesTitleAccent": "corporativos",
      "values": [
        { "name": "Compromiso", "nameAccent": "", "description": "Responsabilidad y dedicación en cada proceso." },
        { "name": "Disciplina", "nameAccent": "", "description": "Constancia para alcanzar tus objetivos." },
        { "name": "Respeto", "nameAccent": "", "description": "Cada persona, a su propio ritmo." },
        { "name": "Pasión", "nameAccent": "por el deporte", "description": "El deporte transforma y nos hace crecer." }
      ],
      "objectivesLabel": "Objetivo general",
      "objectivesTitle": "Procesos deportivos con proyección y propósito",
      "objectivesIntro": "Formar excelentes deportistas con sólidas bases técnicas, garantizando planes de entrenamiento bien estructurados y encaminados al desarrollo de procesos deportivos con visión y proyección olímpica.",
      "objectives": [
        { "text": "Planificar la preparación y los objetivos de cada categoría para avanzar progresivamente." },
        { "text": "Mantener al equipo de entrenadores actualizado frente a reglamentos, técnicas y cambios de cada modalidad." },
        { "text": "Enseñar a las categorías menores mediante la lúdica, la creatividad y una sólida formación técnica." },
        { "text": "Participar en campeonatos y chequeos de Liga y Federación para dar seguimiento a cada proceso." },
        { "text": "Fomentar la sana convivencia y el Fair Play para formar grandes deportistas y excelentes seres humanos." }
      ],
      "recognitions": [
        { "title": "Afiliados", "detail": "Liga de Natación de Antioquia" },
        { "title": "Resolución 432", "detail": "9 de mayo de 2022" },
        { "title": "Medellín", "detail": "Formación y alto rendimiento" }
      ]
    },
    {
      "type": "method",
      "visible": true,
      "nav": { "label": "Metodología", "main": false, "footer": false },
      "image": "/media/method.webp",
      "title": "Entrenamos cuerpo,",
      "titleAccent": "mente y carácter.",
      "titleBreak": false,
      "intro": "En Aquaswim formamos personas íntegras a través del agua. Nuestro enfoque combina técnica, disciplina y valores para lograr bienestar, aprendizaje y alto rendimiento.",
      "link": { "label": "Conoce nuestra filosofía", "href": "#institucional" },
      "principles": [
        { "title": "Aprendizaje", "text": "Técnicas modernas y progresivas adaptadas a cada etapa." },
        { "title": "Bienestar", "text": "Promovemos hábitos saludables y equilibrio físico y mental." },
        { "title": "Disciplina", "text": "Constancia, respeto y trabajo en equipo para avanzar." },
        { "title": "Alto rendimiento", "text": "Visión competitiva y excelencia técnica para cada meta." }
      ]
    },
    {
      "type": "team",
      "visible": true,
      "nav": { "label": "Equipo", "main": false, "footer": false },
      "image": "/media/team.webp",
      "imageAlt": "Entrenadora de Aquaswim sonriendo junto a la piscina",
      "title": "Equipo",
      "titleAccent": "Aquaswim",
      "titleBreak": false,
      "subtitle": "Profesionales apasionados por tu desarrollo.",
      "quote": "Creemos en el potencial de cada persona. Nuestro compromiso es guiarla para que descubra su mejor versión dentro y fuera del agua.",
      "commitments": [
        { "text": "Entrenadores comprometidos" },
        { "text": "Planes de entrenamiento personalizados" },
        { "text": "Acompañamiento integral y humano" }
      ]
    },
    {
      "type": "reels",
      "visible": true,
      "nav": { "label": "Videos", "main": false, "footer": true },
      "eyebrow": "Así se vive Aquaswim",
      "title": "El agua",
      "titleAccent": "en movimiento",
      "titleBreak": false,
      "intro": "Entrenamientos, técnica y equipo. Lo que publicamos cada semana en nuestro Instagram.",
      "moreLabel": "Ver todo en Instagram",
      "items": [
        { "code": "DbUTPzYRWLS", "eyebrow": "Entrenamiento", "title": "Serie de la mañana", "image": "/media/reel-1.webp", "imageAlt": "Deportista de Aquaswim avanzando en crol durante el entrenamiento" },
        { "code": "DbcEFM1xUcc", "eyebrow": "Técnica", "title": "Deslizamiento bajo el agua", "image": "/media/reel-2.webp", "imageAlt": "Nadadora de Aquaswim deslizándose bajo el agua tras el impulso" },
        { "code": "DbraFfZpRNR", "eyebrow": "Constancia", "title": "Un día a la vez", "image": "/media/reel-3.webp", "imageAlt": "Nadadora de Aquaswim tomando aire durante una serie de entrenamiento" }
      ]
    },
    {
      "type": "resources",
      "visible": true,
      "eyebrow": "Información oficial",
      "title": "Todo lo que necesitas,",
      "titleAccent": "en un solo lugar",
      "titleBreak": false,
      "items": [
        { "eyebrow": "Agenda", "label": "Calendario deportivo", "href": "https://calendar.google.com/calendar/embed?ctz=America%2FBogota&src=c_03ffeaf8dd83ba4b44faad723c9544768fa495f4517f91523a561dd6bdd7e10b%40group.calendar.google.com" }
      ]
    },
    {
      "type": "location",
      "visible": true,
      "nav": { "label": "Sede", "main": false, "footer": true },
      "image": "/media/pool.webp",
      "imageAlt": "Entrenadora dando indicaciones a niños en la piscina del Complejo Acuático Atanasio Girardot",
      "eyebrow": "Nuestra sede",
      "city": "Medellín",
      "address": "Complejo Acuático\nAtanasio Girardot",
      "directionsLabel": "Cómo llegar",
      "directionsUrl": "https://maps.google.com/?q=Complejo+Acuatico+Atanasio+Girardot+Medellin",
      "mapQuery": "Complejo Acuático Atanasio Girardot, Medellín"
    },
    {
      "type": "signup",
      "visible": true,
      "nav": { "label": "Inscripciones", "main": true, "footer": true },
      "eyebrow": "Tu proceso comienza aquí",
      "title": "Da el primer paso\nhacia",
      "titleAccent": "tu mejor versión",
      "titleBreak": false,
      "intro": "Cuéntanos qué buscas y te orientaremos hacia el programa ideal.",
      "formTitle": "Elige tu programa",
      "formIntro": "Te llevaremos al formulario oficial de inscripción.",
      "selectLabel": "Programa de interés",
      "selectPlaceholder": "Selecciona una opción",
      "submitLabel": "Abrir formulario oficial",
      "statusText": "El formulario se abrirá en una pestaña nueva.",
      "whatsappLead": "¿Tienes dudas?",
      "whatsappLabel": "Habla con Aquaswim por WhatsApp"
    }
  ]
}
```

- [ ] **Step 3: Crear `tests/helpers.js`**

```js
import { readFileSync } from 'node:fs';

const SITE = new URL('../content/site.json', import.meta.url);

/** Copia nueva del contenido real del sitio, para mutar sin efectos entre pruebas. */
export const loadSite = () => JSON.parse(readFileSync(SITE, 'utf8'));

export const section = (content, type) => content.sections.find((item) => item.type === type);

export const sectionIndex = (content, type) => content.sections.findIndex((item) => item.type === type);
```

- [ ] **Step 4: Escribir las pruebas del esquema (fallan)**

`tests/content/schema.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateContent, SECTION_TYPES, SETTINGS_FIELDS } from '../../src/content/schema.js';
import { loadSite, section, sectionIndex } from '../helpers.js';

const paths = (issues) => issues.map((issue) => issue.path);

test('el contenido actual del sitio es válido y sin advertencias', () => {
  const { errors, warnings } = validateContent(loadSite());
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

test('un campo obligatorio vacío es un error con su ruta', () => {
  const content = loadSite();
  section(content, 'programs').items[1].name = '   ';
  const { errors } = validateContent(content);
  assert.ok(paths(errors).includes(`sections.${sectionIndex(content, 'programs')}.items.1.name`));
});

test('un campo opcional puede quedar vacío', () => {
  const content = loadSite();
  section(content, 'stats').items[0].prefix = '';
  content.settings.social.youtube = '';
  assert.deepEqual(validateContent(content).errors, []);
});

test('un campo de una línea no admite saltos de línea', () => {
  const content = loadSite();
  section(content, 'hero').titleLine1 = 'Haz del\nagua';
  assert.ok(paths(validateContent(content).errors).includes('sections.0.titleLine1'));
});

test('un texto más largo que el máximo es un error', () => {
  const content = loadSite();
  section(content, 'hero').titleLine1 = 'x'.repeat(200);
  assert.ok(paths(validateContent(content).errors).includes('sections.0.titleLine1'));
});

test('los enlaces deben ser https o un ancla', () => {
  const index = sectionIndex(loadSite(), 'programs');
  for (const bad of ['javascript:alert(1)', 'http://ejemplo.com', 'ejemplo.com', '#Mayúsculas']) {
    const content = loadSite();
    section(content, 'programs').items[0].formUrl = bad;
    assert.ok(paths(validateContent(content).errors).includes(`sections.${index}.items.0.formUrl`), bad);
  }
  const content = loadSite();
  section(content, 'programs').items[0].formUrl = '#inscripciones';
  assert.deepEqual(validateContent(content).errors, []);
});

test('las imágenes deben ser rutas de media o uploads', () => {
  for (const bad of ['/../secreto.webp', 'https://otro.com/a.webp', '/media/a.gif', "/media/a'.webp", '/media/sub/a.webp']) {
    const content = loadSite();
    section(content, 'hero').image = bad;
    assert.ok(paths(validateContent(content).errors).includes('sections.0.image'), bad);
  }
  const content = loadSite();
  section(content, 'hero').image = '/uploads/3f9a1c2b7d.webp';
  assert.deepEqual(validateContent(content).errors, []);
});

test('el ícono debe estar en la lista', () => {
  const content = loadSite();
  section(content, 'programs').items[0].icon = 'cohete';
  const index = sectionIndex(content, 'programs');
  assert.ok(paths(validateContent(content).errors).includes(`sections.${index}.items.0.icon`));
});

test('respeta el mínimo y el máximo de cada lista', () => {
  const content = loadSite();
  section(content, 'stats').items.pop();
  const programs = section(content, 'programs');
  programs.items.push(programs.items[0], programs.items[1]);
  const errorPaths = paths(validateContent(content).errors);
  assert.ok(errorPaths.includes(`sections.${sectionIndex(content, 'stats')}.items`));
  assert.ok(errorPaths.includes(`sections.${sectionIndex(content, 'programs')}.items`));
});

test('el código del reel debe ser solo el código, no la URL', () => {
  const content = loadSite();
  section(content, 'reels').items[0].code = 'https://www.instagram.com/reel/DbUTPzYRWLS/';
  const index = sectionIndex(content, 'reels');
  assert.ok(paths(validateContent(content).errors).includes(`sections.${index}.items.0.code`));
});

test('la portada va primero y no se puede ocultar', () => {
  const swapped = loadSite();
  [swapped.sections[0], swapped.sections[1]] = [swapped.sections[1], swapped.sections[0]];
  assert.ok(paths(validateContent(swapped).errors).includes('sections.0'));

  const hidden = loadSite();
  section(hidden, 'hero').visible = false;
  assert.ok(paths(validateContent(hidden).errors).includes('sections.0.visible'));
});

test('cada tipo de sección aparece exactamente una vez', () => {
  const repeated = loadSite();
  repeated.sections.push(structuredClone(section(repeated, 'stats')));
  assert.ok(paths(validateContent(repeated).errors).includes(`sections.${repeated.sections.length - 1}.type`));

  const missing = loadSite();
  missing.sections = missing.sections.filter((item) => item.type !== 'team');
  assert.ok(validateContent(missing).errors.some((issue) => issue.path === 'sections' && issue.message.includes('Equipo')));
});

test('un tipo de sección desconocido es un error', () => {
  const content = loadSite();
  content.sections.push({ type: 'blog', visible: true });
  assert.ok(paths(validateContent(content).errors).includes(`sections.${content.sections.length - 1}.type`));
});

test('un ancla hacia una sección oculta es una advertencia, no un error', () => {
  const content = loadSite();
  section(content, 'signup').visible = false;
  const { errors, warnings } = validateContent(content);
  assert.deepEqual(errors, []);
  assert.ok(paths(warnings).includes('settings.header.ctaHref'));
  assert.ok(paths(warnings).includes('sections.0.secondaryCta.href'));
});

test('la descripción SEO fuera de 70 a 160 caracteres es una advertencia', () => {
  const content = loadSite();
  content.settings.seo.description = 'Muy corta.';
  const { errors, warnings } = validateContent(content);
  assert.deepEqual(errors, []);
  assert.ok(paths(warnings).includes('settings.seo.description'));
});

test('una cantidad de reels que no es múltiplo de 3 es una advertencia', () => {
  const content = loadSite();
  const reels = section(content, 'reels');
  reels.items.push(structuredClone(reels.items[0]));
  const { errors, warnings } = validateContent(content);
  assert.deepEqual(errors, []);
  assert.ok(paths(warnings).includes(`sections.${sectionIndex(content, 'reels')}.items`));
});

test('cada tipo de sección y cada ajuste tiene etiqueta y campos', () => {
  for (const [type, definition] of Object.entries(SECTION_TYPES)) {
    assert.equal(typeof definition.label, 'string', type);
    assert.ok(Array.isArray(definition.fields) && definition.fields.length, type);
  }
  assert.ok(SETTINGS_FIELDS.every((field) => field.type === 'group' && field.label));
});
```

- [ ] **Step 5: Ejecutar las pruebas para comprobar que fallan**

Run: `npm test`
Expected: FAIL con `Cannot find module '…/src/content/schema.js'`.

- [ ] **Step 6: Crear `src/content/schema.js`**

```js
/*
  Esquema del contenido del sitio.

  Lo usan tres consumidores: el render (ids de sección), el panel (genera los
  formularios desde los campos) y el servidor (valida antes de publicar). Por
  eso no depende del DOM ni de Node.

  validateContent devuelve errores (bloquean la publicación) y advertencias
  (no bloquean). Cada problema lleva la ruta del campo con puntos, por ejemplo
  "sections.2.items.0.name", para que el panel lo señale junto al campo.
*/

export const IMAGE_PATH = /^\/((media|uploads)\/)?[A-Za-z0-9_-][A-Za-z0-9._-]*\.(webp|jpe?g|png)$/;
const ANCHOR = /^#[a-z0-9-]+$/;

export const PROGRAM_ICONS = {
  kids: 'Niños',
  swim: 'Nado',
  artistic: 'Artística',
  strength: 'Fuerza',
  rehab: 'Rehabilitación'
};

export const STAT_ICONS = {
  people: 'Personas',
  waves: 'Olas',
  medal: 'Medalla',
  pin: 'Ubicación'
};

const text = (key, label, options = {}) => ({ key, type: 'text', label, required: true, max: 120, ...options });
const textarea = (key, label, options = {}) => ({ key, type: 'textarea', label, required: true, max: 600, ...options });
const url = (key, label, options = {}) => ({ key, type: 'url', label, required: true, max: 500, ...options });
const image = (key, label) => ({ key, type: 'image', label, required: true });
const icon = (key, label, options) => ({ key, type: 'icon', label, options, required: true });
const bool = (key, label) => ({ key, type: 'boolean', label });
const group = (key, label, fields) => ({ key, type: 'group', label, fields });
const list = (key, label, { min, max, itemLabel, fields, multipleOf }) =>
  ({ key, type: 'list', label, min, max, itemLabel, fields, multipleOf });

const nav = group('nav', 'Menú', [
  text('label', 'Texto en el menú', { max: 30 }),
  bool('main', 'Mostrar en el menú principal'),
  bool('footer', 'Mostrar en el pie de página')
]);

const titleFields = [
  textarea('title', 'Título', { max: 120 }),
  text('titleAccent', 'Parte resaltada del título', { required: false, max: 80 }),
  bool('titleBreak', 'Poner la parte resaltada en una línea aparte')
];

const link = (key, label) => group(key, label, [
  text('label', 'Texto', { max: 60 }),
  url('href', 'Enlace')
]);

export const SECTION_TYPES = {
  hero: {
    label: 'Portada',
    id: 'inicio',
    fields: [
      nav,
      text('eyebrow', 'Antetítulo', { max: 80 }),
      text('titleLine1', 'Título, primera línea', { max: 60 }),
      text('titleLine2', 'Título, segunda línea (resaltada)', { max: 60 }),
      textarea('lead', 'Texto de entrada', { max: 200 }),
      image('image', 'Imagen de fondo'),
      link('primaryCta', 'Botón principal'),
      link('secondaryCta', 'Botón secundario')
    ]
  },
  stats: {
    label: 'Cifras',
    id: null,
    fields: [
      list('items', 'Cifras', {
        min: 4,
        max: 4,
        itemLabel: 'label',
        fields: [
          icon('icon', 'Ícono', STAT_ICONS),
          text('prefix', 'Prefijo (por ejemplo +)', { required: false, max: 3 }),
          text('value', 'Valor (si es un número, se anima)', { max: 30 }),
          text('label', 'Etiqueta', { max: 60 })
        ]
      })
    ]
  },
  programs: {
    label: 'Programas',
    id: 'programas',
    fields: [
      nav,
      text('eyebrow', 'Antetítulo', { max: 80 }),
      ...titleFields,
      textarea('intro', 'Introducción', { max: 300 }),
      list('items', 'Programas', {
        min: 3,
        max: 6,
        itemLabel: 'name',
        fields: [
          text('name', 'Nombre', { max: 60 }),
          text('tagline', 'Antetítulo', { max: 60 }),
          text('description', 'Descripción corta', { max: 120 }),
          image('image', 'Foto'),
          text('imageAlt', 'Descripción de la foto (para accesibilidad)', { max: 200 }),
          icon('icon', 'Ícono', PROGRAM_ICONS),
          url('formUrl', 'Enlace al formulario de inscripción'),
          text('actionLabel', 'Texto del botón', { max: 40 })
        ]
      })
    ]
  },
  institutional: {
    label: 'Quiénes somos',
    id: 'institucional',
    fields: [
      nav,
      text('eyebrow', 'Antetítulo', { max: 80 }),
      ...titleFields,
      textarea('intro', 'Introducción', { max: 600 }),
      list('identity', 'Misión y visión', {
        min: 2,
        max: 2,
        itemLabel: 'eyebrow',
        fields: [
          text('eyebrow', 'Antetítulo', { max: 60 }),
          text('title', 'Título', { max: 100 }),
          textarea('body', 'Texto (deja una línea en blanco entre párrafos)', { max: 1200 })
        ]
      }),
      text('valuesTitle', 'Título de valores', { max: 60 }),
      text('valuesTitleAccent', 'Parte resaltada del título de valores', { required: false, max: 60 }),
      list('values', 'Valores', {
        min: 2,
        max: 8,
        itemLabel: 'name',
        fields: [
          text('name', 'Valor', { max: 40 }),
          text('nameAccent', 'Complemento del valor (opcional)', { required: false, max: 40 }),
          text('description', 'Descripción', { max: 120 })
        ]
      }),
      text('objectivesLabel', 'Antetítulo de objetivos', { max: 60 }),
      text('objectivesTitle', 'Título de objetivos', { max: 120 }),
      textarea('objectivesIntro', 'Objetivo general', { max: 600 }),
      list('objectives', 'Objetivos específicos', {
        min: 1,
        max: 8,
        itemLabel: 'text',
        fields: [text('text', 'Objetivo', { max: 200 })]
      }),
      list('recognitions', 'Reconocimientos', {
        min: 3,
        max: 3,
        itemLabel: 'title',
        fields: [
          text('title', 'Título', { max: 40 }),
          text('detail', 'Detalle', { max: 60 })
        ]
      })
    ]
  },
  method: {
    label: 'Metodología',
    id: 'metodologia',
    fields: [
      nav,
      image('image', 'Imagen de fondo'),
      ...titleFields,
      textarea('intro', 'Texto', { max: 600 }),
      link('link', 'Enlace'),
      list('principles', 'Principios', {
        min: 4,
        max: 4,
        itemLabel: 'title',
        fields: [
          text('title', 'Título', { max: 40 }),
          text('text', 'Texto', { max: 140 })
        ]
      })
    ]
  },
  team: {
    label: 'Equipo',
    id: 'equipo',
    fields: [
      nav,
      image('image', 'Foto'),
      text('imageAlt', 'Descripción de la foto (para accesibilidad)', { max: 200 }),
      ...titleFields,
      text('subtitle', 'Subtítulo', { max: 100 }),
      textarea('quote', 'Cita', { max: 400 }),
      list('commitments', 'Compromisos', {
        min: 1,
        max: 6,
        itemLabel: 'text',
        fields: [text('text', 'Compromiso', { max: 80 })]
      })
    ]
  },
  reels: {
    label: 'Videos',
    id: 'videos',
    fields: [
      nav,
      text('eyebrow', 'Antetítulo', { max: 80 }),
      ...titleFields,
      textarea('intro', 'Introducción', { max: 300 }),
      text('moreLabel', 'Texto del enlace a Instagram', { max: 60 }),
      list('items', 'Reels', {
        min: 3,
        max: 6,
        multipleOf: 3,
        itemLabel: 'title',
        fields: [
          text('code', 'Código del reel', {
            max: 20,
            pattern: /^[A-Za-z0-9_-]{5,20}$/,
            patternMessage: 'Pega solo el código: en instagram.com/reel/DbUTPzYRWLS/ el código es DbUTPzYRWLS.'
          }),
          text('eyebrow', 'Antetítulo', { max: 40 }),
          text('title', 'Título', { max: 60 }),
          image('image', 'Miniatura (formato vertical 9:16)'),
          text('imageAlt', 'Descripción de la miniatura (para accesibilidad)', { max: 200 })
        ]
      })
    ]
  },
  resources: {
    label: 'Información oficial',
    id: null,
    fields: [
      text('eyebrow', 'Antetítulo', { max: 80 }),
      ...titleFields,
      list('items', 'Enlaces', {
        min: 1,
        max: 4,
        itemLabel: 'label',
        fields: [
          text('eyebrow', 'Antetítulo', { max: 40 }),
          text('label', 'Texto', { max: 60 }),
          url('href', 'Enlace')
        ]
      })
    ]
  },
  location: {
    label: 'Sede',
    id: 'sede',
    fields: [
      nav,
      image('image', 'Foto'),
      text('imageAlt', 'Descripción de la foto (para accesibilidad)', { max: 200 }),
      text('eyebrow', 'Antetítulo', { max: 60 }),
      text('city', 'Ciudad', { max: 40 }),
      textarea('address', 'Dirección', { max: 160 }),
      text('directionsLabel', 'Texto del botón', { max: 40 }),
      url('directionsUrl', 'Enlace a Google Maps'),
      text('mapQuery', 'Búsqueda del mapa embebido', { max: 160 })
    ]
  },
  signup: {
    label: 'Inscripciones',
    id: 'inscripciones',
    fields: [
      nav,
      text('eyebrow', 'Antetítulo', { max: 80 }),
      ...titleFields,
      textarea('intro', 'Introducción', { max: 300 }),
      text('formTitle', 'Título del formulario', { max: 60 }),
      text('formIntro', 'Texto del formulario', { max: 160 }),
      text('selectLabel', 'Etiqueta del selector', { max: 60 }),
      text('selectPlaceholder', 'Opción vacía del selector', { max: 60 }),
      text('submitLabel', 'Texto del botón', { max: 40 }),
      text('statusText', 'Texto de ayuda bajo el botón', { max: 160 }),
      text('whatsappLead', 'Texto antes del enlace de WhatsApp', { max: 60 }),
      text('whatsappLabel', 'Texto del enlace de WhatsApp', { max: 80 })
    ]
  }
};

export const SETTINGS_FIELDS = [
  group('seo', 'Buscadores y redes sociales', [
    text('title', 'Título de la página', { max: 70 }),
    textarea('description', 'Descripción para buscadores', { max: 300, recommend: [70, 160] }),
    text('ogTitle', 'Título al compartir', { max: 90 }),
    textarea('ogDescription', 'Descripción al compartir', { max: 300 }),
    image('ogImage', 'Imagen al compartir (1200 × 630)'),
    text('ogImageAlt', 'Descripción de la imagen al compartir', { max: 200 })
  ]),
  group('organization', 'Organización', [
    text('name', 'Nombre legal', { max: 100 }),
    text('alternateName', 'Nombre corto', { max: 60 }),
    textarea('description', 'Descripción para Google', { max: 300 }),
    text('streetAddress', 'Dirección', { max: 120 }),
    text('locality', 'Ciudad', { max: 60 }),
    text('region', 'Departamento', { max: 60 })
  ]),
  group('contact', 'Contacto', [
    text('whatsappPhone', 'WhatsApp (con indicativo, solo números)', {
      max: 15,
      pattern: /^\d{8,15}$/,
      patternMessage: 'Escribe solo números, con el indicativo del país. Ejemplo: 573022808709.'
    }),
    text('phoneDisplay', 'Teléfono como se muestra', { max: 30 }),
    textarea('whatsappMessage', 'Mensaje inicial de WhatsApp', { max: 300 }),
    text('floatingLabel', 'Texto del botón flotante', { max: 30 })
  ]),
  group('social', 'Redes sociales', [
    url('facebook', 'Facebook', { required: false }),
    url('instagram', 'Instagram', { required: false }),
    url('youtube', 'YouTube', { required: false })
  ]),
  group('header', 'Encabezado', [
    text('ctaLabel', 'Texto del botón', { max: 40 }),
    url('ctaHref', 'Enlace del botón')
  ]),
  group('footer', 'Pie de página', [
    text('tagline', 'Frase', { max: 120 }),
    text('navTitle', 'Título de la navegación', { max: 40 }),
    text('socialTitle', 'Título de redes', { max: 40 }),
    text('legal', 'Texto legal', { max: 160 })
  ])
];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const isHttpsUrl = (value) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

function validateString(field, value, path, report) {
  if (value === undefined || value === null) value = '';
  if (typeof value !== 'string') return report.error(path, 'Debe ser texto.');
  const trimmed = value.trim();
  if (!trimmed) {
    if (field.required) report.error(path, 'Este campo es obligatorio.');
    return;
  }
  if (field.max && value.length > field.max) report.error(path, `Máximo ${field.max} caracteres.`);
  if (field.type === 'text' && /[\r\n]/.test(value)) report.error(path, 'Este campo no admite saltos de línea.');
  if (field.pattern && !field.pattern.test(value)) report.error(path, field.patternMessage);
  if (field.recommend) {
    const [min, max] = field.recommend;
    if (value.length < min || value.length > max) {
      report.warn(path, `Se recomiendan entre ${min} y ${max} caracteres (ahora tiene ${value.length}).`);
    }
  }
  if (field.type === 'url') {
    if (ANCHOR.test(value)) {
      if (!report.visibleIds.has(value.slice(1))) {
        report.warn(path, `El enlace apunta a una sección oculta o inexistente (${value}).`);
      }
    } else if (!isHttpsUrl(value)) {
      report.error(path, 'Usa un enlace que empiece por https:// o un ancla como #programas.');
    }
  }
  if (field.type === 'image' && !IMAGE_PATH.test(value)) report.error(path, 'Imagen no válida.');
}

function validateFields(fields, object, basePath, report) {
  for (const field of fields) {
    const path = basePath ? `${basePath}.${field.key}` : field.key;
    const value = object[field.key];
    switch (field.type) {
      case 'text':
      case 'textarea':
      case 'url':
      case 'image':
        validateString(field, value, path, report);
        break;
      case 'icon':
        if (!Object.hasOwn(field.options, value)) report.error(path, 'Elige un ícono de la lista.');
        break;
      case 'boolean':
        if (typeof value !== 'boolean') report.error(path, 'Debe ser sí o no.');
        break;
      case 'group':
        if (!isObject(value)) report.error(path, 'Falta este grupo de campos.');
        else validateFields(field.fields, value, path, report);
        break;
      case 'list':
        if (!Array.isArray(value)) {
          report.error(path, 'Debe ser una lista.');
          break;
        }
        if (value.length < field.min) report.error(path, `Debe tener al menos ${field.min} elementos.`);
        if (value.length > field.max) report.error(path, `Puede tener como máximo ${field.max} elementos.`);
        if (field.multipleOf && value.length % field.multipleOf !== 0) {
          report.warn(path, `Se ve mejor con un número de elementos múltiplo de ${field.multipleOf}.`);
        }
        value.forEach((item, index) => {
          const itemPath = `${path}.${index}`;
          if (!isObject(item)) report.error(itemPath, 'Elemento no válido.');
          else validateFields(field.fields, item, itemPath, report);
        });
        break;
      default:
        throw new Error(`Tipo de campo desconocido en el esquema: ${field.type}`);
    }
  }
}

export function validateContent(content) {
  const errors = [];
  const warnings = [];
  const report = {
    error: (path, message) => errors.push({ path, message }),
    warn: (path, message) => warnings.push({ path, message }),
    visibleIds: new Set()
  };

  if (!isObject(content)) {
    report.error('', 'El contenido debe ser un objeto.');
    return { errors, warnings };
  }
  if (!Array.isArray(content.sections)) {
    report.error('sections', 'Faltan las secciones.');
    return { errors, warnings };
  }

  for (const item of content.sections) {
    const id = SECTION_TYPES[item?.type]?.id;
    if (id && item.visible === true) report.visibleIds.add(id);
  }

  if (!isObject(content.settings)) report.error('settings', 'Faltan los ajustes generales.');
  else validateFields(SETTINGS_FIELDS, content.settings, 'settings', report);

  const seen = new Set();
  content.sections.forEach((item, index) => {
    const path = `sections.${index}`;
    const definition = SECTION_TYPES[item?.type];
    if (!definition) {
      report.error(`${path}.type`, `Tipo de sección desconocido: ${item?.type}.`);
      return;
    }
    if (seen.has(item.type)) report.error(`${path}.type`, `La sección «${definition.label}» está repetida.`);
    seen.add(item.type);
    if (typeof item.visible !== 'boolean') report.error(`${path}.visible`, 'Indica si la sección es visible.');
    validateFields(definition.fields, item, path, report);
  });

  for (const [type, definition] of Object.entries(SECTION_TYPES)) {
    if (!seen.has(type)) report.error('sections', `Falta la sección «${definition.label}».`);
  }

  if (content.sections[0]?.type !== 'hero') {
    report.error('sections.0', 'La portada debe ser la primera sección.');
  } else if (content.sections[0].visible !== true) {
    report.error('sections.0.visible', 'La portada no se puede ocultar.');
  }

  return { errors, warnings };
}
```

- [ ] **Step 7: Ejecutar las pruebas**

Run: `npm test`
Expected: PASS, 17 pruebas. Si `el contenido actual del sitio es válido` falla, el mensaje muestra la ruta y la regla. Se corrige el dato en `site.json` solo si el dato está mal copiado del HTML. Si el dato es correcto y el límite es demasiado bajo, se ajusta el `max` del esquema.

- [ ] **Step 8: Commit**

```bash
git add package.json content/site.json src/content/schema.js tests/helpers.js tests/content/schema.test.js
git commit -m "Extrae el contenido del sitio a JSON y lo valida con un esquema

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Piezas del render, metadatos y estructura común

**Files:**
- Create: `src/render/escape.js`, `src/render/parts.js`, `src/render/icons.js`, `src/render/head.js`, `src/render/chrome.js`
- Test: `tests/render/parts.test.js`, `tests/render/head.test.js`, `tests/render/chrome.test.js`

**Interfaces:**
- Consumes: `SECTION_TYPES`, `STAT_ICONS` de `src/content/schema.js`; `loadSite`, `section` de `tests/helpers.js`.
- Produces:
  - `escape.js`: `esc(value) → string`, `text(value) → string` (`\n` → `<br />`), `paragraphs(value) → string` (`<p>` por bloque separado con una línea en blanco).
  - `parts.js`: `findSection(content, type)`, `sectionId(type) → string|null`, `arrow(name) → string` (con `name` igual a `'arrow-right'`, `'arrow-up-right'` o `'chevron-right'`), `isExternal(href)`, `linkAttrs(href) → 'href="…"' + target/rel si es externo`, `heading(title, accent, onNewLine) → string`, `whatsappUrl(contact) → string`, `navItems(content, 'main'|'footer') → { id, label }[]`, `formatNumber(n) → string` (es-CO).
  - `icons.js`: `brandMark(className, separator?)`, `BRAND_COPY`, `STAT_SVGS: Record<STAT_ICONS key, string>`.
  - `head.js`: `SITE_URL`, `absoluteUrl(path)`, `structuredData(content) → object`, `renderHead(content) → string`.
  - `chrome.js`: `renderHeader(content)`, `renderFooter(content)`, `renderFloatingWhatsapp(content)`, `renderReelDialog(content)`, `SKIP_LINK`.

- [ ] **Step 1: Escribir las pruebas (fallan)**

`tests/render/parts.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esc, text, paragraphs } from '../../src/render/escape.js';
import { heading, linkAttrs, navItems, whatsappUrl, formatNumber, sectionId } from '../../src/render/parts.js';
import { STAT_SVGS } from '../../src/render/icons.js';
import { STAT_ICONS } from '../../src/content/schema.js';
import { loadSite, section } from '../helpers.js';

test('esc escapa los caracteres de HTML y tolera vacíos', () => {
  assert.equal(esc('<a href="x">\'&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  assert.equal(esc(undefined), '');
  assert.equal(esc(null), '');
});

test('text convierte saltos de línea en <br /> después de escapar', () => {
  assert.equal(text('Uno <b>\ndos'), 'Uno &lt;b&gt;<br />dos');
});

test('paragraphs separa por líneas en blanco', () => {
  assert.equal(paragraphs('Uno\n\nDos\ntres\n \n'), '<p>Uno</p>\n<p>Dos<br />tres</p>');
});

test('heading une título y acento con espacio o salto de línea', () => {
  assert.equal(heading('Conoce nuestros', 'programas', false), 'Conoce nuestros <span>programas</span>');
  assert.equal(heading('Formamos deportistas', 'con calidad humana', true), 'Formamos deportistas<br /><span>con calidad humana</span>');
  assert.equal(heading('Da el primer paso\nhacia', 'tu mejor versión', false), 'Da el primer paso<br />hacia <span>tu mejor versión</span>');
  assert.equal(heading('Solo título', '', false), 'Solo título');
});

test('linkAttrs abre en otra pestaña solo los enlaces externos', () => {
  assert.equal(linkAttrs('#programas'), 'href="#programas"');
  assert.equal(linkAttrs('https://a.com/?x=1&y=2'), 'href="https://a.com/?x=1&amp;y=2" target="_blank" rel="noreferrer"');
});

test('whatsappUrl codifica el mensaje igual que el sitio actual', () => {
  assert.equal(
    whatsappUrl(loadSite().settings.contact),
    'https://api.whatsapp.com/send/?phone=573022808709&text=Hola%20Aquaswim%2C%20quiero%20informaci%C3%B3n%20sobre%20sus%20programas.&type=phone_number&app_absent=0'
  );
});

test('navItems lista las secciones visibles marcadas, en orden', () => {
  const content = loadSite();
  assert.deepEqual(navItems(content, 'main').map((item) => item.id), ['inicio', 'programas', 'institucional', 'inscripciones']);
  assert.deepEqual(navItems(content, 'footer').map((item) => item.label), ['Servicios', 'Quiénes somos', 'Videos', 'Sede', 'Inscripciones']);
  section(content, 'programs').visible = false;
  assert.ok(!navItems(content, 'main').some((item) => item.id === 'programas'));
});

test('formatNumber usa separador de miles colombiano', () => {
  assert.equal(formatNumber(2500), '2.500');
});

test('sectionId devuelve null para secciones sin ancla', () => {
  assert.equal(sectionId('stats'), null);
  assert.equal(sectionId('location'), 'sede');
});

test('hay un SVG para cada ícono de cifra del esquema', () => {
  assert.deepEqual(Object.keys(STAT_SVGS).sort(), Object.keys(STAT_ICONS).sort());
});
```

`tests/render/head.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderHead, structuredData } from '../../src/render/head.js';
import { loadSite, section } from '../helpers.js';

test('renderHead escribe título, descripción y etiquetas sociales', () => {
  const head = renderHead(loadSite());
  assert.ok(head.includes('<title>Clases de natación en Medellín para niños y adultos | Aquaswim</title>'));
  assert.ok(head.includes('<meta name="description" content="Clases de natación para niños desde los 4 años'));
  assert.ok(head.includes('<meta property="og:image" content="https://www.corporacionaquaswim.com/og-image.jpg" />'));
  assert.ok(head.includes('<meta name="twitter:title" content="Aquaswim | Clases de natación en Medellín" />'));
});

test('renderHead escapa el contenido', () => {
  const content = loadSite();
  content.settings.seo.title = 'A "B" <C>';
  assert.ok(renderHead(content).includes('<title>A &quot;B&quot; &lt;C&gt;</title>'));
});

test('el JSON-LD no puede cerrar la etiqueta script', () => {
  const content = loadSite();
  content.settings.organization.description = '</script><script>alert(1)</script>';
  const head = renderHead(content);
  assert.equal(head.match(/<\/script>/g).length, 1);
  assert.ok(head.includes('\\u003c/script>'));
});

test('structuredData deriva programas, teléfono y redes', () => {
  const data = structuredData(loadSite());
  assert.equal(data['@type'], 'SportsClub');
  assert.equal(data.telephone, '+57 302 280 8709');
  assert.deepEqual(data.sameAs, [
    'https://www.facebook.com/Corpdepaquaswim',
    'https://www.instagram.com/cdaquaswim/',
    'https://www.youtube.com/@Corporaci%C3%B3nAquaSwim'
  ]);
  assert.equal(data.hasOfferCatalog.itemListElement.length, 5);
  assert.equal(data.hasOfferCatalog.itemListElement[0].itemOffered.name, 'Natación niños');
});

test('structuredData omite programas ocultos y redes vacías', () => {
  const content = loadSite();
  section(content, 'programs').visible = false;
  content.settings.social.youtube = '';
  const data = structuredData(content);
  assert.equal(data.hasOfferCatalog, undefined);
  assert.equal(data.sameAs.length, 2);
});
```

`tests/render/chrome.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderHeader, renderFooter, renderFloatingWhatsapp, renderReelDialog } from '../../src/render/chrome.js';
import { loadSite, section } from '../helpers.js';

test('el encabezado lista el menú principal y marca el primero como activo', () => {
  const header = renderHeader(loadSite());
  assert.ok(header.includes('<a class="active" href="#inicio">Inicio</a>'));
  assert.ok(header.includes('<a href="#programas">Servicios</a>'));
  assert.ok(header.includes('<a class="button button-small nav-cta" href="#inscripciones">Inscríbete ahora</a>'));
  assert.ok(!header.includes('#sede'));
});

test('el pie lista su navegación, las redes con contenido y el texto legal', () => {
  const content = loadSite();
  content.settings.social.youtube = '';
  const footer = renderFooter(content);
  assert.ok(footer.includes('<a href="#sede">Sede</a>'));
  assert.ok(footer.includes('aria-label="Aquaswim en Facebook"'));
  assert.ok(!footer.includes('YouTube'));
  assert.ok(footer.includes('Contactar a Aquaswim por WhatsApp'));
  assert.ok(footer.includes('© <span id="year"></span> Corporación Deportiva Aquaswim. Todos los derechos reservados.'));
});

test('ocultar una sección la quita del pie', () => {
  const content = loadSite();
  section(content, 'location').visible = false;
  assert.ok(!renderFooter(content).includes('#sede'));
});

test('el botón flotante y el diálogo usan los datos de contacto y redes', () => {
  const content = loadSite();
  assert.ok(renderFloatingWhatsapp(content).includes('<span>Escríbenos</span>'));
  assert.ok(renderFloatingWhatsapp(content).includes('phone=573022808709'));
  assert.ok(renderReelDialog(content).includes('href="https://www.instagram.com/cdaquaswim/"'));
});
```

- [ ] **Step 2: Ejecutar para comprobar que fallan**

Run: `npm test`
Expected: FAIL con `Cannot find module '…/src/render/escape.js'`.

- [ ] **Step 3: Crear `src/render/escape.js`**

```js
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapa texto para contenido y atributos HTML. null y undefined se vuelven ''. */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ENTITIES[char]);

/** Escapa y convierte cada salto de línea en <br />. */
export const text = (value) => esc(value).replace(/\r?\n/g, '<br />');

/** Un <p> por bloque separado con una línea en blanco; dentro del bloque, \n es <br />. */
export const paragraphs = (value) => String(value ?? '')
  .split(/\r?\n[ \t]*\r?\n/)
  .map((block) => block.trim())
  .filter(Boolean)
  .map((block) => `<p>${text(block)}</p>`)
  .join('\n');
```

- [ ] **Step 4: Crear `src/render/parts.js`**

```js
import { esc, text } from './escape.js';
import { SECTION_TYPES } from '../content/schema.js';

export const findSection = (content, type) => content.sections.find((item) => item.type === type);

export const sectionId = (type) => SECTION_TYPES[type].id;

export const arrow = (name) => `<svg class="arrow-icon" aria-hidden="true"><use href="#icon-${name}" /></svg>`;

export const isExternal = (href) => /^https?:\/\//.test(href);

export const linkAttrs = (href) =>
  `href="${esc(href)}"${isExternal(href) ? ' target="_blank" rel="noreferrer"' : ''}`;

/** Título con parte resaltada: "Conoce nuestros <span>programas</span>". */
export const heading = (title, accent, onNewLine = false) => {
  if (!accent) return text(title);
  return `${text(title)}${onNewLine ? '<br />' : ' '}<span>${text(accent)}</span>`;
};

export const whatsappUrl = ({ whatsappPhone, whatsappMessage }) =>
  `https://api.whatsapp.com/send/?phone=${encodeURIComponent(whatsappPhone)}&text=${encodeURIComponent(whatsappMessage)}&type=phone_number&app_absent=0`;

/** Enlaces de menú derivados de las secciones visibles; where es 'main' o 'footer'. */
export const navItems = (content, where) => content.sections
  .filter((item) => item.visible && sectionId(item.type) && item.nav?.[where])
  .map((item) => ({ id: sectionId(item.type), label: item.nav.label }));

const numberFormat = new Intl.NumberFormat('es-CO');
export const formatNumber = (value) => numberFormat.format(value);
```

- [ ] **Step 5: Crear `src/render/icons.js`**

```js
const BRAND_PATHS = [
  '<path d="M36 35c-10-6-12-14-8-22 3-7 12-9 18-4 6 4 6 13 1 18-3 3-8 3-11 0-3-3-3-7 0-10 2-2 5-2 7 0"/>',
  '<path d="M34 38c-1 12-8 18-17 17-8 0-13-8-10-15 2-7 10-10 16-6 4 2 5 7 3 11-2 3-6 4-9 2-3-2-4-5-2-8"/>',
  '<path d="M39 39c11-5 19-2 23 6 4 7 0 15-7 17-7 2-14-3-14-10 0-4 4-7 8-7 4 0 7 3 7 6 0 3-3 6-6 5"/>'
].join('');

/** Isotipo de Aquaswim. className: brand-mark (encabezado y pie) o signup-mark. */
export const brandMark = (className) =>
  `<svg class="${className}" viewBox="0 0 72 72" aria-hidden="true">${BRAND_PATHS}</svg>`;

export const BRAND_COPY = '<span class="brand-copy"><small>Corporación Deportiva</small><strong>aqua<span>swim</span></strong></span>';

/** Íconos de las cifras; las claves coinciden con STAT_ICONS del esquema. */
export const STAT_SVGS = {
  people: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="16" cy="15" r="6"/><circle cx="33" cy="17" r="5"/><path d="M5 38v-5c0-7 5-11 11-11s12 4 12 11v5M28 27c7-3 14 1 14 8v3"/></svg>',
  waves: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M3 26c5 0 5 4 10 4s5-4 10-4 5 4 10 4 5-4 10-4M3 36c5 0 5 4 10 4s5-4 10-4 5 4 10 4 5-4 10-4M11 22l9-12 8 9 8-6 7 8"/></svg>',
  medal: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 5h20l-5 12H19L14 5Z"/><circle cx="24" cy="30" r="10"/><path d="m20 31 3 3 6-7"/></svg>',
  pin: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 44S9 31 9 18a15 15 0 0 1 30 0c0 13-15 26-15 26Z"/><circle cx="24" cy="18" r="5"/></svg>'
};
```

- [ ] **Step 6: Crear `src/render/head.js`**

```js
import { esc } from './escape.js';
import { findSection, isExternal } from './parts.js';

export const SITE_URL = 'https://www.corporacionaquaswim.com';

export const absoluteUrl = (path) => (isExternal(path) ? path : `${SITE_URL}${path}`);

// "<" escapado como \u003c: el JSON sigue siendo válido y no puede cerrar el <script>.
const jsonForScript = (data) => JSON.stringify(data, null, 2).replace(/</g, '\\u003c');

export function structuredData(content) {
  const { seo, organization, contact, social } = content.settings;
  const programs = findSection(content, 'programs');
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsClub',
    '@id': `${SITE_URL}/#club`,
    name: organization.name,
    alternateName: organization.alternateName,
    description: organization.description,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/logo.png`,
    image: absoluteUrl(seo.ogImage),
    telephone: contact.phoneDisplay,
    address: {
      '@type': 'PostalAddress',
      streetAddress: organization.streetAddress,
      addressLocality: organization.locality,
      addressRegion: organization.region,
      addressCountry: 'CO'
    },
    areaServed: { '@type': 'City', name: organization.locality },
    sport: 'Natación',
    sameAs: [social.facebook, social.instagram, social.youtube].filter(Boolean),
    hasOfferCatalog: programs?.visible
      ? {
        '@type': 'OfferCatalog',
        name: 'Programas',
        itemListElement: programs.items.map((program) => ({
          '@type': 'Offer',
          itemOffered: { '@type': 'Service', name: program.name, description: program.description }
        }))
      }
      : undefined
  };
}

export function renderHead(content) {
  const { seo } = content.settings;
  const image = absoluteUrl(seo.ogImage);
  return [
    `<title>${esc(seo.title)}</title>`,
    `<meta name="description" content="${esc(seo.description)}" />`,
    `<meta property="og:title" content="${esc(seo.ogTitle)}" />`,
    `<meta property="og:description" content="${esc(seo.ogDescription)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:alt" content="${esc(seo.ogImageAlt)}" />`,
    `<meta name="twitter:title" content="${esc(seo.ogTitle)}" />`,
    `<meta name="twitter:description" content="${esc(seo.ogDescription)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
    `<script type="application/ld+json">\n${jsonForScript(structuredData(content))}\n</script>`
  ].join('\n    ');
}
```

- [ ] **Step 7: Crear `src/render/chrome.js`**

```js
import { esc, text } from './escape.js';
import { arrow, navItems, whatsappUrl } from './parts.js';
import { brandMark, BRAND_COPY } from './icons.js';

export const SKIP_LINK = '<a class="skip-link" href="#contenido">Saltar al contenido</a>';

export function renderHeader(content) {
  const { header } = content.settings;
  const links = navItems(content, 'main')
    .map((item, index) => `          <a${index === 0 ? ' class="active"' : ''} href="#${item.id}">${esc(item.label)}</a>`)
    .join('\n');
  return `<header class="site-header">
      <div class="nav-shell">
        <a class="brand" href="#inicio" aria-label="Aquaswim, inicio">
          ${brandMark('brand-mark')}
          ${BRAND_COPY}
        </a>

        <button class="menu-toggle" type="button" aria-controls="main-nav" aria-expanded="false" aria-label="Abrir menú">
          <span></span><span></span><span></span>
        </button>

        <nav class="main-nav" id="main-nav" aria-label="Navegación principal">
${links}
        </nav>

        <a class="button button-small nav-cta" href="${esc(header.ctaHref)}">${esc(header.ctaLabel)}</a>
      </div>
    </header>`;
}

const SOCIAL = [
  ['facebook', 'Aquaswim en Facebook'],
  ['instagram', 'Aquaswim en Instagram'],
  ['youtube', 'Aquaswim en YouTube']
];

export function renderFooter(content) {
  const { footer, social, contact } = content.settings;
  const links = navItems(content, 'footer').map((item) => `<a href="#${item.id}">${esc(item.label)}</a>`).join('');
  const socialLinks = SOCIAL
    .filter(([key]) => social[key])
    .map(([key, label]) => `          <a href="${esc(social[key])}" target="_blank" rel="noreferrer" aria-label="${label}"><svg aria-hidden="true"><use href="#icon-${key}" /></svg></a>`)
    .concat(`          <a href="${esc(whatsappUrl(contact))}" target="_blank" rel="noreferrer" aria-label="Contactar a Aquaswim por WhatsApp"><svg aria-hidden="true"><use href="#icon-whatsapp" /></svg></a>`)
    .join('\n');
  return `<footer class="site-footer">
      <div class="container footer-layout">
        <div class="footer-brand">
          <a class="brand" href="#inicio" aria-label="Aquaswim, volver al inicio">${brandMark('brand-mark')}${BRAND_COPY}</a>
          <p>${text(footer.tagline)}</p>
        </div>
        <div class="footer-navigation">
          <h2 id="footer-nav-title">${esc(footer.navTitle)}</h2>
          <nav aria-labelledby="footer-nav-title">${links}</nav>
        </div>
        <div class="footer-social">
          <h2>${esc(footer.socialTitle)}</h2>
          <div class="social-links">
${socialLinks}
        </div>
        </div>
      </div>
      <div class="container legal">© <span id="year"></span> ${esc(footer.legal)}</div>
    </footer>`;
}

export function renderFloatingWhatsapp(content) {
  const { contact } = content.settings;
  return `<a class="floating-whatsapp" href="${esc(whatsappUrl(contact))}" target="_blank" rel="noreferrer" aria-label="Escribir a Aquaswim por WhatsApp"><svg aria-hidden="true"><use href="#icon-whatsapp" /></svg><span>${esc(contact.floatingLabel)}</span></a>`;
}

export function renderReelDialog(content) {
  const instagram = content.settings.social.instagram || 'https://www.instagram.com/';
  return `<dialog class="reel-dialog" id="reel-dialog" aria-label="Reproductor de video">
      <div class="reel-dialog-panel">
        <button class="reel-dialog-close" type="button" aria-label="Cerrar video"><svg aria-hidden="true"><use href="#icon-close" /></svg></button>
        <div class="reel-dialog-frame"></div>
        <a class="reel-dialog-link" href="${esc(instagram)}" target="_blank" rel="noreferrer">¿No se ve el video? Ábrelo en Instagram ${arrow('arrow-up-right')}</a>
      </div>
    </dialog>`;
}
```

- [ ] **Step 8: Ejecutar las pruebas**

Run: `npm test`
Expected: PASS en todas las pruebas (esquema y render).

- [ ] **Step 9: Commit**

```bash
git add src/render tests/render
git commit -m "Agrega las piezas del render: escape, metadatos, encabezado y pie

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Secciones de portada, cifras, programas e inscripciones

**Files:**
- Create: `src/render/sections/hero.js`, `src/render/sections/stats.js`, `src/render/sections/programs.js`, `src/render/sections/signup.js`
- Test: `tests/render/sections-a.test.js`

**Interfaces:**
- Consumes: `esc`, `text` (escape.js); `arrow`, `heading`, `linkAttrs`, `formatNumber`, `findSection`, `whatsappUrl` (parts.js); `STAT_SVGS`, `brandMark` (icons.js).
- Produces: cada módulo exporta `render(section, ctx) → string`. `ctx = { content, nextAnchor: { id, label } | null }`. `nextAnchor` solo lo usa la portada. `programs.js` exporta además `sectionHeading(section, headingId) → string`, que reutilizan los reels.

- [ ] **Step 1: Escribir las pruebas (fallan)**

`tests/render/sections-a.test.js`:

```js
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
  assert.ok(html.includes('<h2 id="programs-title">Conoce nuestros <span>programas</span></h2>'));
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
```

- [ ] **Step 2: Ejecutar para comprobar que fallan**

Run: `npm test`
Expected: FAIL con `Cannot find module '…/src/render/sections/hero.js'`.

- [ ] **Step 3: Crear `src/render/sections/hero.js`**

```js
import { esc, text } from '../escape.js';
import { arrow, linkAttrs } from '../parts.js';

export function render(section, { nextAnchor }) {
  const image = `--hero-image: url('${section.image}')`;
  const cue = nextAnchor
    ? `\n        <a class="scroll-cue" href="#${nextAnchor.id}" aria-label="Ver ${esc(nextAnchor.label.toLowerCase())}"><span></span></a>`
    : '';
  return `<section class="hero" id="inicio" aria-labelledby="hero-title" style="${esc(image)}">
        <div class="hero-scene" aria-hidden="true">
          <div class="hero-layer hero-depth"></div>
          <div class="hero-layer hero-media"></div>
        </div>
        <div class="hero-shade"></div>
        <div class="hero-scene" aria-hidden="true">
          <div class="water-light water-light-one"></div>
          <div class="hero-layer caustics"><i></i><i></i></div>
          <div class="hero-layer bubbles"></div>
        </div>
        <div class="container hero-content reveal">
          <p class="eyebrow">${text(section.eyebrow)}</p>
          <h1 id="hero-title"><span class="line"><i>${esc(section.titleLine1)}</i></span><span class="line"><i class="accent">${esc(section.titleLine2)}</i></span></h1>
          <div class="wave-rule" aria-hidden="true"><i></i><i></i><i></i></div>
          <p class="hero-lead">${text(section.lead)}</p>
          <div class="hero-actions">
            <a class="button" ${linkAttrs(section.primaryCta.href)}>${esc(section.primaryCta.label)} ${arrow('arrow-right')}</a>
            <a class="button button-outline" ${linkAttrs(section.secondaryCta.href)}>${esc(section.secondaryCta.label)} ${arrow('arrow-up-right')}</a>
          </div>
        </div>${cue}
      </section>`;
}
```

- [ ] **Step 4: Crear `src/render/sections/stats.js`**

```js
import { esc } from '../escape.js';
import { formatNumber } from '../parts.js';
import { STAT_SVGS } from '../icons.js';

const statValue = ({ prefix, value }) => (/^\d+$/.test(value)
  ? `<strong data-count="${value}" data-prefix="${esc(prefix)}">${esc(prefix)}${formatNumber(Number(value))}</strong>`
  : `<strong>${esc(prefix)}${esc(value)}</strong>`);

export function render(section) {
  const items = section.items.map((item) => `          <article class="stat">
            ${STAT_SVGS[item.icon]}
            <p>${statValue(item)}<span>${esc(item.label)}</span></p>
          </article>`).join('\n');
  return `<section class="stats-wrap" aria-label="Nuestra experiencia">
        <div class="container stats-card reveal">
${items}
        </div>
      </section>`;
}
```

- [ ] **Step 5: Crear `src/render/sections/programs.js`**

```js
import { esc, text } from '../escape.js';
import { arrow, heading } from '../parts.js';

/** Encabezado compartido por programas y reels: antetítulo, título y entrada. */
export const sectionHeading = (section, headingId) => `<div class="section-heading reveal">
            <p class="eyebrow">${text(section.eyebrow)}</p>
            <h2 id="${headingId}">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>
            <p>${text(section.intro)}</p>
          </div>`;

const card = (program) => `            <article class="program-card reveal">
              <img src="${esc(program.image)}" alt="${esc(program.imageAlt)}" loading="lazy" />
              <div class="program-overlay"></div>
              <div class="program-icon" aria-hidden="true"><svg><use href="#icon-program-${program.icon}" /></svg></div>
              <div class="program-copy"><p>${esc(program.tagline)}</p><h3>${esc(program.name)}</h3><span>${esc(program.description)}</span><a class="program-action" href="${esc(program.formUrl)}" target="_blank" rel="noreferrer" aria-label="${esc(`Abrir formulario oficial de ${program.name}`)}"><span>${esc(program.actionLabel)}</span>${arrow('arrow-up-right')}</a></div>
            </article>`;

export function render(section) {
  const count = section.items.length;
  return `<section class="section programs" id="programas" aria-labelledby="programs-title">
        <div class="container">
          ${sectionHeading(section, 'programs-title')}
          <div class="program-grid" data-cards="${count}" style="--count: ${count}">
${section.items.map(card).join('\n')}
          </div>
        </div>
      </section>`;
}
```

- [ ] **Step 6: Crear `src/render/sections/signup.js`**

```js
import { esc, text } from '../escape.js';
import { arrow, findSection, heading, whatsappUrl } from '../parts.js';
import { brandMark } from '../icons.js';

export function render(section, { content }) {
  const programs = findSection(content, 'programs').items;
  const options = programs.map((program) => `<option value="${esc(program.formUrl)}">${esc(program.name)}</option>`).join('');
  const whatsapp = whatsappUrl(content.settings.contact);
  return `<section class="signup section" id="inscripciones" aria-labelledby="signup-title">
        <div class="container signup-grid">
          <div class="signup-copy reveal">
            ${brandMark('signup-mark')}
            <div><p class="eyebrow">${text(section.eyebrow)}</p><h2 id="signup-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2><p>${text(section.intro)}</p></div>
          </div>
          <form class="signup-form reveal" novalidate>
            <div class="form-heading field-wide"><span>01</span><div><h3>${esc(section.formTitle)}</h3><p>${esc(section.formIntro)}</p></div></div>
            <div class="field field-wide"><label for="program">${esc(section.selectLabel)}</label><select id="program" name="program" required><option value="">${esc(section.selectPlaceholder)}</option>${options}</select></div>
            <button class="button field-wide" type="submit">${esc(section.submitLabel)} ${arrow('arrow-up-right')}</button>
            <p class="form-status field-wide" role="status" aria-live="polite">${esc(section.statusText)}</p>
            <a class="whatsapp-inline field-wide" href="${esc(whatsapp)}" target="_blank" rel="noreferrer"><svg aria-hidden="true"><use href="#icon-whatsapp" /></svg><span>${esc(section.whatsappLead)} <strong>${esc(section.whatsappLabel)}</strong></span>${arrow('arrow-up-right')}</a>
          </form>
        </div>
      </section>`;
}
```

- [ ] **Step 7: Ejecutar las pruebas**

Run: `npm test`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/render/sections tests/render/sections-a.test.js
git commit -m "Renderiza portada, cifras, programas e inscripciones desde el contenido

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Resto de secciones y página completa

**Files:**
- Create: `src/render/sections/institutional.js`, `src/render/sections/method.js`, `src/render/sections/team.js`, `src/render/sections/reels.js`, `src/render/sections/resources.js`, `src/render/sections/location.js`, `src/render/index.js`
- Test: `tests/render/sections-b.test.js`, `tests/render/page.test.js`

**Interfaces:**
- Consumes: todo lo de las Tasks 3 y 4, en particular `sectionHeading` de `programs.js`.
- Produces: `renderPage(content) → { head: string, body: string }` y `RENDERERS: Record<type, render>` en `src/render/index.js`. `body` incluye el salto al contenido, el encabezado, `<main id="contenido">`, el pie, el botón flotante y el diálogo de reels. El sprite de íconos no va aquí: queda en la plantilla `index.html`.

- [ ] **Step 1: Escribir las pruebas (fallan)**

`tests/render/sections-b.test.js`:

```js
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
  assert.ok(html.includes('<h2 id="institutional-title">Formamos deportistas<br /><span>con calidad humana</span></h2>'));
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
  assert.ok(html.includes('<a class="text-link" href="#institucional">Conoce nuestra filosofía <svg'));
  assert.equal((html.match(/class="method-principle reveal"/g) || []).length, 4);
});

test('equipo: foto, cita y compromisos', () => {
  const html = run(team, 'team');
  assert.ok(html.includes('<img src="/media/team.webp" alt="Entrenadora de Aquaswim sonriendo junto a la piscina" loading="lazy" />'));
  assert.ok(html.includes('<blockquote class="coach-statement"><p>Creemos en el potencial'));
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
  assert.ok(html.includes('<h2 id="location-title">Medellín</h2><p>Complejo Acuático<br />Atanasio Girardot</p>'));
  assert.ok(html.includes('<iframe src="https://www.google.com/maps?q=Complejo%20Acu%C3%A1tico%20Atanasio%20Girardot%2C%20Medell%C3%ADn&amp;z=16&amp;output=embed" title="Mapa: Complejo Acuático Atanasio Girardot, Medellín"'));
  assert.ok(html.includes('data-parallax="0.1"'));
});
```

`tests/render/page.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderPage, RENDERERS } from '../../src/render/index.js';
import { SECTION_TYPES } from '../../src/content/schema.js';
import { loadSite, section } from '../helpers.js';

test('hay un render para cada tipo de sección del esquema', () => {
  assert.deepEqual(Object.keys(RENDERERS).sort(), Object.keys(SECTION_TYPES).sort());
});

test('la página respeta el orden de las secciones y omite las ocultas', () => {
  const content = loadSite();
  section(content, 'method').visible = false;
  const reels = content.sections.findIndex((item) => item.type === 'reels');
  const [moved] = content.sections.splice(reels, 1);
  content.sections.splice(2, 0, moved);
  const { body } = renderPage(content);
  assert.ok(!body.includes('id="metodologia"'));
  assert.ok(body.indexOf('id="videos"') < body.indexOf('id="programas"'));
  assert.ok(body.includes('<a class="scroll-cue" href="#videos" aria-label="Ver videos">'));
});

test('el cuerpo incluye la estructura común una sola vez', () => {
  const { body, head } = renderPage(loadSite());
  for (const marker of ['class="skip-link"', '<header class="site-header">', '<main id="contenido">', '<footer class="site-footer">', 'class="floating-whatsapp"', 'id="reel-dialog"']) {
    assert.equal(body.split(marker).length - 1, 1, marker);
  }
  assert.ok(head.startsWith('<title>'));
});
```

- [ ] **Step 2: Ejecutar para comprobar que fallan**

Run: `npm test`
Expected: FAIL con `Cannot find module '…/src/render/sections/institutional.js'`.

- [ ] **Step 3: Crear `src/render/sections/institutional.js`**

```js
import { esc, text, paragraphs } from '../escape.js';
import { arrow, heading } from '../parts.js';

const identityCard = (card, index) => `            <article class="identity-card reveal">
              <span class="identity-index">${String(index + 1).padStart(2, '0')}</span>
              <p class="eyebrow">${esc(card.eyebrow)}</p>
              <h3>${esc(card.title)}</h3>
              ${paragraphs(card.body)}
            </article>`;

const valueEntry = (value) => {
  const accent = value.nameAccent ? ` <span>${esc(value.nameAccent)}</span>` : '';
  return `              <div class="value-entry reveal"><dt>${esc(value.name)}${accent}</dt><dd>${esc(value.description)}</dd></div>`;
};

export function render(section) {
  const recognitions = section.recognitions
    .map((item) => `            <p><strong>${esc(item.title)}</strong><span>${esc(item.detail)}</span></p>`)
    .join('\n            <i></i>\n');
  return `<section class="institutional section" id="institucional" aria-labelledby="institutional-title">
        <div class="container">
          <div class="institutional-intro reveal">
            <div>
              <p class="eyebrow">${text(section.eyebrow)}</p>
              <h2 id="institutional-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>
            </div>
            <p>${text(section.intro)}</p>
          </div>

          <div class="identity-grid">
${section.identity.map(identityCard).join('\n')}
          </div>

          <section class="values-section" aria-labelledby="values-title">
            <div class="values-heading reveal">
              <h2 id="values-title">${heading(section.valuesTitle, section.valuesTitleAccent, false)}</h2>
            </div>
            <dl class="values-list">
${section.values.map(valueEntry).join('\n')}
            </dl>
          </section>

          <details class="objectives reveal">
            <summary><span><small>${esc(section.objectivesLabel)}</small>${esc(section.objectivesTitle)}</span>${arrow('chevron-right')}</summary>
            <div class="objectives-content">
              <p>${text(section.objectivesIntro)}</p>
              <ul>
${section.objectives.map((item) => `                <li>${esc(item.text)}</li>`).join('\n')}
              </ul>
            </div>
          </details>

          <div class="recognition reveal" aria-label="Reconocimientos institucionales">
${recognitions}
          </div>
        </div>
      </section>`;
}
```

- [ ] **Step 4: Crear `src/render/sections/method.js`**

```js
import { esc, text } from '../escape.js';
import { arrow, heading, linkAttrs } from '../parts.js';

export function render(section) {
  const principles = section.principles
    .map((item) => `            <article class="method-principle reveal"><h3>${esc(item.title)}</h3><p>${esc(item.text)}</p></article>`)
    .join('\n');
  return `<section class="method section" id="metodologia" aria-labelledby="method-title">
        <div class="method-scene" aria-hidden="true"><img src="${esc(section.image)}" alt="" loading="lazy" /></div>
        <div class="container">
          <div class="method-intro reveal">
            <h2 id="method-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>
            <p>${text(section.intro)}</p>
            <a class="text-link" ${linkAttrs(section.link.href)}>${esc(section.link.label)} ${arrow('arrow-right')}</a>
          </div>
          <div class="method-principles">
${principles}
          </div>
        </div>
      </section>`;
}
```

- [ ] **Step 5: Crear `src/render/sections/team.js`**

```js
import { esc, text } from '../escape.js';
import { heading } from '../parts.js';

export function render(section) {
  const commitments = section.commitments.map((item) => `              <li>${esc(item.text)}</li>`).join('\n');
  return `<section class="coach-section" id="equipo" aria-labelledby="coach-title">
        <div class="container coach-feature">
          <figure class="coach-portrait reveal"><img src="${esc(section.image)}" alt="${esc(section.imageAlt)}" loading="lazy" /></figure>
          <div class="coach-story reveal">
            <h2 id="coach-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>
            <p class="coach-subtitle">${esc(section.subtitle)}</p>
            <blockquote class="coach-statement"><p>${text(section.quote)}</p></blockquote>
            <ul class="coach-commitments">
${commitments}
            </ul>
          </div>
        </div>
      </section>`;
}
```

- [ ] **Step 6: Crear `src/render/sections/reels.js`**

```js
import { esc } from '../escape.js';
import { arrow } from '../parts.js';
import { sectionHeading } from './programs.js';

const card = (reel) => `            <article class="reel-card reveal">
              <button class="reel-trigger" type="button" data-reel="${esc(reel.code)}" data-reel-title="${esc(reel.title)}" aria-label="${esc(`Reproducir video: ${reel.title}`)}">
                <img src="${esc(reel.image)}" alt="${esc(reel.imageAlt)}" loading="lazy" width="450" height="800" />
                <span class="reel-overlay"></span>
                <span class="reel-play" aria-hidden="true"><svg><use href="#icon-play" /></svg></span>
                <span class="reel-copy"><small>${esc(reel.eyebrow)}</small><strong>${esc(reel.title)}</strong></span>
              </button>
            </article>`;

export function render(section, { content }) {
  const instagram = content.settings.social.instagram;
  const more = instagram
    ? `
          <div class="reel-footer reveal">
            <a class="text-link" href="${esc(instagram)}" target="_blank" rel="noreferrer">${esc(section.moreLabel)} ${arrow('arrow-up-right')}</a>
          </div>`
    : '';
  return `<section class="section reels" id="videos" aria-labelledby="reels-title">
        <div class="container">
          ${sectionHeading(section, 'reels-title')}
          <div class="reel-grid">
${section.items.map(card).join('\n')}
          </div>${more}
        </div>
      </section>`;
}
```

- [ ] **Step 7: Crear `src/render/sections/resources.js`**

```js
import { esc, text } from '../escape.js';
import { arrow, heading, linkAttrs } from '../parts.js';

export function render(section) {
  const links = section.items
    .map((item) => `<a ${linkAttrs(item.href)}><span><small>${esc(item.eyebrow)}</small>${esc(item.label)}</span>${arrow('arrow-up-right')}</a>`)
    .join('\n            ');
  return `<section class="official-resources" aria-labelledby="resources-title">
        <div class="container resources-grid">
          <div class="resources-heading reveal"><p class="eyebrow">${text(section.eyebrow)}</p><h2 id="resources-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2></div>
          <div class="resource-links reveal">
            ${links}
          </div>
        </div>
      </section>`;
}
```

- [ ] **Step 8: Crear `src/render/sections/location.js`**

```js
import { esc, text } from '../escape.js';
import { arrow } from '../parts.js';

export function render(section) {
  const map = `https://www.google.com/maps?q=${encodeURIComponent(section.mapQuery)}&z=16&output=embed`;
  return `<section class="location" id="sede" aria-labelledby="location-title">
        <div class="location-photo" data-parallax="0.1"><img src="${esc(section.image)}" alt="${esc(section.imageAlt)}" loading="lazy" /></div>
        <div class="location-info reveal">
          <div class="location-summary">
            <div class="location-pin" aria-hidden="true"><span></span></div>
            <div><p class="eyebrow">${esc(section.eyebrow)}</p><h2 id="location-title">${esc(section.city)}</h2><p>${text(section.address)}</p><a class="button button-outline" href="${esc(section.directionsUrl)}" target="_blank" rel="noreferrer">${esc(section.directionsLabel)} ${arrow('arrow-up-right')}</a></div>
          </div>
          <div class="location-map">
            <iframe src="${esc(map)}" title="${esc(`Mapa: ${section.mapQuery}`)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
          </div>
        </div>
      </section>`;
}
```

- [ ] **Step 9: Crear `src/render/index.js`**

```js
/*
  Render del sitio a partir de content/site.json.

  Funciones puras: corren en el build (plugin de Vite) y en el navegador
  (vista previa del panel). No tocan el DOM ni el sistema de archivos.
  Asumen contenido ya validado con validateContent().
*/
import { renderHead } from './head.js';
import { SKIP_LINK, renderHeader, renderFooter, renderFloatingWhatsapp, renderReelDialog } from './chrome.js';
import { sectionId } from './parts.js';
import { render as hero } from './sections/hero.js';
import { render as stats } from './sections/stats.js';
import { render as programs } from './sections/programs.js';
import { render as institutional } from './sections/institutional.js';
import { render as method } from './sections/method.js';
import { render as team } from './sections/team.js';
import { render as reels } from './sections/reels.js';
import { render as resources } from './sections/resources.js';
import { render as location } from './sections/location.js';
import { render as signup } from './sections/signup.js';

export const RENDERERS = { hero, stats, programs, institutional, method, team, reels, resources, location, signup };

/** Primera sección visible después de la portada que tiene ancla y etiqueta de menú. */
const nextAnchor = (content) => {
  const visible = content.sections.filter((item) => item.visible);
  const next = visible.slice(1).find((item) => sectionId(item.type) && item.nav?.label);
  return next ? { id: sectionId(next.type), label: next.nav.label } : null;
};

export function renderPage(content) {
  const ctx = { content, nextAnchor: nextAnchor(content) };
  const main = content.sections
    .filter((item) => item.visible)
    .map((item) => `      ${RENDERERS[item.type](item, ctx)}`)
    .join('\n\n');
  const body = [
    SKIP_LINK,
    renderHeader(content),
    `<main id="contenido">\n${main}\n    </main>`,
    renderFooter(content),
    renderFloatingWhatsapp(content),
    renderReelDialog(content)
  ].join('\n\n    ');
  return { head: renderHead(content), body };
}
```

- [ ] **Step 10: Ejecutar las pruebas**

Run: `npm test`
Expected: PASS en todas.

- [ ] **Step 11: Commit**

```bash
git add src/render tests/render
git commit -m "Completa el render de todas las secciones y de la página

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Plugin de Vite

**Files:**
- Create: `vite-plugin-content.js`
- Test: `tests/vite-plugin-content.test.js`

**Interfaces:**
- Consumes: `renderPage` (`src/render/index.js`), `validateContent` (`src/content/schema.js`).
- Produces:
  - `HEAD_MARK = '<!--content:head-->'` y `BODY_MARK = '<!--content:body-->'`
  - `loadContent(file) → content`, que lanza un error con la lista de problemas si el contenido no es válido
  - `injectContent(html, content) → string`
  - `stampSitemap(xml, date) → string`
  - `default contentPlugin({ file? })`, un plugin de Vite

- [ ] **Step 1: Escribir las pruebas (fallan)**

`tests/vite-plugin-content.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadContent, injectContent, stampSitemap, HEAD_MARK, BODY_MARK } from '../vite-plugin-content.js';
import { loadSite } from './helpers.js';

const TEMPLATE = `<html><head>${HEAD_MARK}</head><body>${BODY_MARK}<script src="/script.js"></script></body></html>`;

test('injectContent reemplaza ambos marcadores', () => {
  const html = injectContent(TEMPLATE, loadSite());
  assert.ok(!html.includes(HEAD_MARK) && !html.includes(BODY_MARK));
  assert.ok(html.includes('<head><title>'));
  assert.ok(html.includes('<main id="contenido">'));
  assert.ok(html.endsWith('<script src="/script.js"></script></body></html>'));
});

test('injectContent no interpreta patrones de reemplazo como $& en el contenido', () => {
  const content = loadSite();
  content.settings.seo.title = 'Precio $& y $1';
  assert.ok(injectContent(TEMPLATE, content).includes('<title>Precio $&amp; y $1</title>'));
});

test('injectContent falla si la plantilla no tiene los marcadores', () => {
  assert.throws(() => injectContent('<html></html>', loadSite()), /marcador/);
});

test('loadContent lanza un error con las rutas de los problemas', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aquaswim-'));
  const file = join(dir, 'site.json');
  const content = loadSite();
  content.sections[0].titleLine1 = '';
  writeFileSync(file, JSON.stringify(content));
  assert.throws(() => loadContent(file), /sections\.0\.titleLine1/);
});

test('loadContent devuelve el contenido válido', () => {
  const dir = mkdtempSync(join(tmpdir(), 'aquaswim-'));
  const file = join(dir, 'site.json');
  writeFileSync(file, JSON.stringify(loadSite()));
  assert.equal(loadContent(file).sections[0].type, 'hero');
});

test('stampSitemap actualiza todas las fechas lastmod', () => {
  const xml = '<url><lastmod>2026-01-01</lastmod></url><url><lastmod>2025-05-05</lastmod></url>';
  assert.equal(stampSitemap(xml, '2026-12-18'), '<url><lastmod>2026-12-18</lastmod></url><url><lastmod>2026-12-18</lastmod></url>');
});
```

- [ ] **Step 2: Ejecutar para comprobar que fallan**

Run: `npm test`
Expected: FAIL con `Cannot find module '…/vite-plugin-content.js'`.

- [ ] **Step 3: Crear `vite-plugin-content.js`**

```js
/*
  Inyecta el contenido de content/site.json en index.html.

  - transformIndexHtml con order 'post': el HTML inyectado es HTML final que
    solo referencia rutas de public/ (/media/...), así que Vite no necesita
    procesarlo. Con 'pre' Vite interpretaba sus atributos style y el build
    fallaba en Windows cuando la terminal abría la carpeta con la unidad en
    minúscula (g:\ en vez de G:\).
  - En desarrollo, editar site.json recarga la página.
  - Al terminar el build, pone la fecha del día en los <lastmod> del sitemap.
  - Si el contenido no es válido, el build falla con la lista de problemas.
*/
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { renderPage } from './src/render/index.js';

// En Windows la letra de unidad puede llegar en mayúscula o minúscula.
const samePath = (a, b) => resolve(a).toLowerCase() === resolve(b).toLowerCase();
import { validateContent } from './src/content/schema.js';

export const HEAD_MARK = '<!--content:head-->';
export const BODY_MARK = '<!--content:body-->';

export function loadContent(file) {
  const content = JSON.parse(readFileSync(file, 'utf8'));
  const { errors } = validateContent(content);
  if (errors.length) {
    const list = errors.map((issue) => `  - ${issue.path}: ${issue.message}`).join('\n');
    throw new Error(`El contenido de ${file} no es válido:\n${list}`);
  }
  return content;
}

export function injectContent(html, content) {
  for (const mark of [HEAD_MARK, BODY_MARK]) {
    if (!html.includes(mark)) throw new Error(`La plantilla index.html no tiene el marcador ${mark}.`);
  }
  const { head, body } = renderPage(content);
  // Funciones de reemplazo: así "$&" o "$1" dentro del contenido se insertan tal cual.
  return html.replace(HEAD_MARK, () => head).replace(BODY_MARK, () => body);
}

export const stampSitemap = (xml, date) => xml.replace(/<lastmod>[^<]*<\/lastmod>/g, `<lastmod>${date}</lastmod>`);

export default function contentPlugin({ file = 'content/site.json' } = {}) {
  let outDir;
  let contentFile;
  return {
    name: 'aquaswim-content',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      contentFile = resolve(config.root, file);
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        // Solo la página pública; el panel (/admin/index.html) tendrá su propia entrada.
        if (ctx.path !== '/index.html') return html;
        return injectContent(html, loadContent(contentFile));
      }
    },
    configureServer(server) {
      server.watcher.add(contentFile);
      server.watcher.on('change', (changed) => {
        if (samePath(changed, contentFile)) server.ws.send({ type: 'full-reload' });
      });
    },
    closeBundle() {
      const sitemap = join(outDir, 'sitemap.xml');
      if (!existsSync(sitemap)) return;
      const today = new Date().toISOString().slice(0, 10);
      writeFileSync(sitemap, stampSitemap(readFileSync(sitemap, 'utf8'), today));
    }
  };
}
```

- [ ] **Step 4: Ejecutar las pruebas**

Run: `npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add vite-plugin-content.js tests/vite-plugin-content.test.js
git commit -m "Agrega el plugin de Vite que inyecta el contenido en index.html

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Migración del sitio al contenido

Conecta todo: `index.html` pasa a ser plantilla, las imágenes se mueven a `public/media/`, el CSS toma la imagen de portada de una propiedad y la grilla de programas se adapta a la cantidad. Se verifica contra la línea base de la Task 1.

**Files:**
- Create: `vite.config.js`
- Modify: `index.html`, `styles.css:149` y `:195`, `:404-407`, `:330`, `motion.css:131`, `scripts/optimize-images.mjs`, `vercel.json`, `README.md`
- Move: `assets/{method,pool,program-adults,program-artistic,program-kids,program-multifunctional,program-rehab,team,reel-1,reel-2,reel-3}.webp` → `public/media/`

**Interfaces:**
- Consumes: `contentPlugin` (Task 6), `tests/visual/baseline/` (Task 1).

- [ ] **Step 1: Mover las imágenes de contenido**

```bash
mkdir -p public/media
for name in method pool program-adults program-artistic program-kids program-multifunctional program-rehab team reel-1 reel-2 reel-3; do
  git mv "assets/$name.webp" "public/media/$name.webp"
done
```

`assets/favicon.svg` y los originales `assets/reel-N.png` se quedan donde están. El favicon lo sigue procesando Vite y los PNG son fuentes de `optimize-images`.

- [ ] **Step 2: Convertir `index.html` en plantilla**

Reemplazar el archivo completo por:

```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#011321" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="https://www.corporacionaquaswim.com/" />

    <meta property="og:type" content="website" />
    <meta property="og:locale" content="es_CO" />
    <meta property="og:site_name" content="Corporación Deportiva Aquaswim" />
    <meta property="og:url" content="https://www.corporacionaquaswim.com/" />
    <meta name="twitter:card" content="summary_large_image" />

    <!-- El título, las descripciones y el JSON-LD salen de content/site.json -->
    <!--content:head-->

    <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="/styles.css" />
    <link rel="stylesheet" href="/motion.css" />
  </head>
  <body>
    <svg class="svg-sprite" aria-hidden="true">
      <symbol id="icon-arrow-right" viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6" /></symbol>
      <symbol id="icon-arrow-up-right" viewBox="0 0 24 24"><path d="M6 18 18 6M8 6h10v10" /></symbol>
      <symbol id="icon-chevron-right" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6" /></symbol>
      <symbol id="icon-facebook" viewBox="0 0 24 24"><path d="M14 8h3V4h-3c-3 0-5 2-5 5v3H6v4h3v8h4v-8h3.2l.8-4h-4V9c0-.6.4-1 1-1Z" /></symbol>
      <symbol id="icon-instagram" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" class="fill-dot" /></symbol>
      <symbol id="icon-youtube" viewBox="0 0 24 24"><path d="M21 8.2c-.2-1.5-1.2-2.5-2.7-2.7C16.4 5.2 14.3 5 12 5s-4.4.2-6.3.5C4.2 5.7 3.2 6.7 3 8.2 2.8 9.4 2.7 10.7 2.7 12s.1 2.6.3 3.8c.2 1.5 1.2 2.5 2.7 2.7 1.9.3 4 .5 6.3.5s4.4-.2 6.3-.5c1.5-.2 2.5-1.2 2.7-2.7.2-1.2.3-2.5.3-3.8s-.1-2.6-.3-3.8Z" /><path d="m10 9 5 3-5 3V9Z" class="fill-dot" /></symbol>
      <symbol id="icon-whatsapp" viewBox="0 0 24 24"><path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.5L3 20.5l1.3-4.7a8.5 8.5 0 1 1 16.2-4.1Z" /><path d="M8.4 7.5c.3-.3.7-.2.9.1l1 2c.1.3.1.6-.1.8l-.7.8c.6 1.3 1.6 2.3 2.9 2.9l.8-.8c.2-.2.5-.2.8-.1l2 1c.3.2.4.6.2.9-.6 1-1.5 1.5-2.7 1.4-3.4-.5-6.2-3.2-6.7-6.7-.1-1 .5-1.8 1.6-2.3Z" /></symbol>
      <symbol id="icon-program-kids" viewBox="0 0 24 24"><circle cx="8" cy="7" r="2" /><path d="M2 13c2.5-2.4 5-3.6 7.4-3.6 2.7 0 3.2 3.2 5.8 3.2 2.1 0 3.6-1.5 5.8-3M3 17c1.8 0 1.8 1.5 3.6 1.5S8.4 17 10.2 17s1.8 1.5 3.6 1.5 1.8-1.5 3.6-1.5 1.8 1.5 3.6 1.5" /></symbol>
      <symbol id="icon-program-swim" viewBox="0 0 24 24"><circle cx="16.5" cy="6.5" r="2" /><path d="m3 12 6.5-4 5 3.5 6.5-2M2 16c2 0 2 1.7 4 1.7S8 16 10 16s2 1.7 4 1.7 2-1.7 4-1.7 2 1.7 4 1.7M3 21c2 0 2-1.5 4-1.5S9 21 11 21s2-1.5 4-1.5 2 1.5 4 1.5" /></symbol>
      <symbol id="icon-program-artistic" viewBox="0 0 24 24"><circle cx="12" cy="5" r="2" /><path d="M12 7v7M4 10l8 3 8-3M8 21l4-7 4 7M5 19c1.6 0 1.6 1.3 3.2 1.3" /></symbol>
      <symbol id="icon-program-strength" viewBox="0 0 24 24"><path d="M7 8v8M4 9.5v5M17 8v8M20 9.5v5M7 12h10M2 11v2M22 11v2" /></symbol>
      <symbol id="icon-program-rehab" viewBox="0 0 24 24"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z" /></symbol>
      <symbol id="icon-play" viewBox="0 0 24 24"><path d="M8 5.2v13.6L19 12 8 5.2Z" class="fill-dot" /></symbol>
      <symbol id="icon-close" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></symbol>
    </svg>

    <!-- Todo el contenido visible sale de content/site.json -->
    <!--content:body-->

    <script type="module" src="/script.js"></script>
    <script type="module" src="/motion.js"></script>
    <script type="module" src="/reels.js"></script>
  </body>
</html>
```

El sprite es el mismo del `index.html` actual (líneas 77 a 90). Comprobación: `git diff HEAD -- index.html | grep "^[-+] *<symbol"` no debe mostrar nada. Las etiquetas `og:image:width` y `og:image:height` se eliminan a propósito: la imagen para redes ahora se puede cambiar y sus dimensiones no son fijas.

- [ ] **Step 3: Crear `vite.config.js`**

```js
import { defineConfig } from 'vite';
import content from './vite-plugin-content.js';

export default defineConfig({
  plugins: [content()]
});
```

- [ ] **Step 4: Ajustar el CSS**

En `styles.css`, en la regla `.hero` (línea 149):

```css
  background: var(--surface) var(--hero-image) 62% 40% / cover no-repeat;
```

En `motion.css`, en `.hero-media` (línea 131):

```css
  background: var(--hero-image) 62% 40% / cover no-repeat;
```

En `styles.css`, la grilla de programas toma la cantidad de tarjetas. Línea 195:

```css
.program-grid { display: grid; grid-template-columns: repeat(var(--count, 5), 1fr); gap: 15px; }
```

En el bloque `@media (max-width: 1200px) and (min-width: 1021px)` (líneas 404 a 407), el centrado de la segunda fila solo vale para 5 tarjetas:

```css
  .program-grid { grid-template-columns: repeat(6, 1fr); }
  .program-card { grid-column: span 2; }
  .program-grid[data-cards="5"] .program-card:nth-child(4) { grid-column: 2 / span 2; }
  .program-grid[data-cards="5"] .program-card:nth-child(5) { grid-column: span 2; }
```

En `styles.css` (línea 330), los enlaces oficiales van apilados, así que el separador pasa a ser horizontal:

```css
.resource-links a + a { border-top: 1px solid rgba(69, 222, 216, .14); }
```

- [ ] **Step 5: Ajustar `scripts/optimize-images.mjs`**

Las fuentes siguen en `assets/` y las salidas van a `public/media/`. Reemplazar la definición de `asset` al principio del archivo por:

```js
const asset = (name) => fileURLToPath(new URL(`../assets/${name}`, import.meta.url));
const media = (name) => fileURLToPath(new URL(`../public/media/${name}`, import.meta.url));
```

En las dos llamadas `.toFile(asset(output))` del archivo (la de fotos y la de miniaturas de reels), cambiar a `.toFile(media(output))`. Comprobación: `grep -n "toFile" scripts/optimize-images.mjs` muestra solo `media(`.

- [ ] **Step 6: Cabeceras de caché para `/media`**

En `vercel.json`, agregar a `"headers"`, después del bloque de `/assets/(.*)`:

```json
    {
      "source": "/media/(.*)",
      "headers": [{ "key": "Cache-Control", "value": "public, max-age=86400, stale-while-revalidate=604800" }]
    }
```

Los archivos de `/media` no llevan hash en el nombre, por eso no pueden ser `immutable`.

- [ ] **Step 7: Compilar y correr las pruebas**

Run: `npm test && npm run build`
Expected: pruebas en PASS y build sin errores. Comprobar el resultado:

Run: `grep -c "data-reel=" dist/index.html && grep -o "/media/[a-z0-9-]*\.webp" dist/index.html | sort -u && ls dist/media`
Expected: `3`, las 11 rutas `/media/…` usadas y los mismos 11 archivos `.webp` en `dist/media`.

- [ ] **Step 8: Comparar con la línea base**

Run: `npm run visual:capture -- tests/visual/after && npm run visual:compare -- tests/visual/baseline tests/visual/after --allow footer`
Expected: todas las secciones en `OK` y `footer` en `OK` o `PERMITIDO`. Si una sección falla, abrir `tests/visual/after/diff-<archivo>.png`: lo rojo es lo que cambió. Corregir el render de esa sección comparándolo con el HTML anterior (`git show HEAD:index.html`, porque la plantilla todavía no tiene commit) hasta que pase. No se sube el umbral.

- [ ] **Step 9: Pasar la verificación funcional existente**

Run (en segundo plano): `npm run preview`
Run: `npm run check:visual`
Expected: `desktop: OK (1440x1000)` y `mobile: OK (390x844)`. Detener el `preview` al terminar.

- [ ] **Step 10: Probar la recarga en desarrollo**

Run (en segundo plano): `npm run dev`
Abrir `http://127.0.0.1:5173`, cambiar en `content/site.json` el `eyebrow` de la portada, guardar y comprobar que la página se recarga con el texto nuevo. Revertir el cambio y detener el servidor.

- [ ] **Step 11: Actualizar el README**

En `README.md`, en la tabla de "Estructura", agregar estas filas antes de `styles.css`:

```markdown
| `content/site.json` | Todo el contenido: textos, imágenes, programas, reels, enlaces y orden de secciones |
| `src/content/schema.js` | Qué campos tiene cada sección y cómo se validan |
| `src/render/` | Convierte el contenido en el HTML de la página |
| `vite-plugin-content.js` | Inyecta ese HTML en `index.html` al compilar y en desarrollo |
```

Agregar después de la tabla:

```markdown
`index.html` es una plantilla: el contenido visible no se edita ahí, sino en
`content/site.json`. Si el contenido no cumple el esquema, `npm run build`
falla y lista cada campo con problema. Las imágenes de contenido van en
`public/media/` y se referencian como `/media/<nombre>.webp`.

`npm test` corre las pruebas del esquema y del render. `npm run
visual:capture -- <carpeta>` y `npm run visual:compare -- <antes> <después>`
comparan el sitio por secciones, píxel a píxel.
```

En la sección "Galería de videos", reemplazar el párrafo que empieza en "Para cambiar un video, edita su `<article class="reel-card">`" y su lista numerada por:

```markdown
Para cambiar un video, edita su elemento en la sección `reels` de
`content/site.json`:

1. `code`: el código de la URL del reel.
   `instagram.com/reel/DbUTPzYRWLS/` → `DbUTPzYRWLS`.
2. `eyebrow` y `title`: antetítulo y título.
3. `image` e `imageAlt`: deja la portada en `assets/reel-N.png` (o `.jpg`) y
   ejecuta `npm run optimize:images`, que la recorta a 9:16 y genera
   `public/media/reel-N.webp`.
```

- [ ] **Step 12: Commit**

```bash
git add -A index.html vite.config.js styles.css motion.css scripts/optimize-images.mjs vercel.json README.md assets public/media
git commit -m "Genera la página desde content/site.json

index.html pasa a ser una plantilla. Las imágenes de contenido se mueven a
public/media para que el panel pueda referenciarlas por ruta estable. La
portada toma su imagen de --hero-image y la grilla de programas se adapta
a la cantidad de tarjetas.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 13: Comprobar el estado final**

Run: `git status --short`
Expected: solo `?? myairbridge-bmuzjZ2RRZQ.zip`, que ya estaba antes y no es parte de este trabajo.
