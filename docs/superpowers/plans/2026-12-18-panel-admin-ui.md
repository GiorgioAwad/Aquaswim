# Panel /admin (etapa 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir el panel `/admin`. Con él, el personal de Aquaswim edita el contenido del sitio, lo ve en vivo en una vista previa real y lo publica, todo sobre la API de la etapa 2.

**Architecture:**
- **Páginas.** El panel es una segunda entrada de Vite (`admin/index.html`) hecha con Preact. La vista previa es una tercera entrada (`admin/preview.html`) que dibuja el borrador con el mismo `renderPage` del sitio, dentro de un iframe del mismo origen.
- **Lógica.** Toda la lógica que no toca el DOM vive en módulos `.js` puros en `admin/src/lib/` y `admin/src/preview/`, y se prueba con `node:test`: rutas, estado del editor, cliente de la API, borrador, imágenes, publicación y preparación de la vista previa. Los componentes `.jsx` se prueban de punta a punta con `playwright-core`, contra `vite` en modo desarrollo.
- **API de desarrollo.** En desarrollo, un plugin de Vite monta la API real (`server/app.js`) sobre el Redis y el GitHub falsos de `tests/fakes/`. Así el panel se usa y se prueba sin credenciales.

**Tech Stack:**
- Preact 11 (`preact`, `preact/hooks`), con el JSX automático de esbuild (`jsxImportSource: 'preact'`).
- Vite 7, con una app de varias páginas.
- APIs web: `fetch`, `postMessage`, `localStorage`, IndexedDB, `createImageBitmap`, canvas y `crypto.subtle`.
- Pruebas: `node:test` y `playwright-core` con el Chrome instalado.

**Spec:** `docs/superpowers/specs/2026-12-18-panel-admin-design.md`: secciones 2 (vista previa), 3 (panel), 6 (publicación), 7 (errores) y 8 (pruebas). Las etapas anteriores son `docs/superpowers/plans/2026-12-18-contenido-como-datos.md` y `docs/superpowers/plans/2026-12-18-api-panel.md`.

## Global Constraints

**Rama, dependencias y alcance**
- Rama `panel-admin`. No hacer push ni merge sin autorización expresa del usuario: un push a `main` publica el sitio, y uno a `panel-admin` crea un despliegue de vista previa.
- La única dependencia nueva es `preact` (`^11.3.0`), en `dependencies`. No se agrega ninguna otra.
- La página pública no cambia. No modificar `src/render/**`, `index.html`, `styles.css`, `motion.css`, `script.js`, `motion.js` ni `reels.js`. El build no puede mezclar scripts del panel con los de la página pública, así que el panel no usa `import()` dinámico: Vite compartiría su ayudante de precarga con la página pública. `tests/build.test.js` lo vigila.

**Dónde va cada cosa**
- El código del panel va en `admin/`.
- Los módulos de `admin/src/lib/` y `admin/src/preview/prepare.js` y `protocol.js` no usan JSX ni tocan `window` o `document` al importarse. Se prueban en `tests/admin/`.
- Los componentes van en `admin/src/components/*.jsx`. Se prueban en `tests/e2e/panel.e2e.js` con `npm run test:e2e`, que necesita Chrome en `C:\Program Files\Google\Chrome\Application\chrome.exe` o en la variable `CHROME_PATH`.

**Pruebas**
- Las pruebas usan `node:test` y `node:assert/strict`, no tocan la red y van en `tests/`. `npm test` corre `tests/**/*.test.js`; las de punta a punta usan la extensión `.e2e.js` para quedar fuera de `npm test`.

**Textos y commits**
- Todo texto que ve una persona va en español y sin jerga técnica.
- No agregar al repositorio `myairbridge-bmuzjZ2RRZQ.zip` ni ningún `.env*`.
- Mensajes de commit en español, en imperativo, terminados con la línea `Co-Authored-By` del modelo que hace el commit.

**Valores exactos**
- Vista previa:
  - debounce de 150 ms;
  - ancho de 1280 px (escritorio) o 390 px (celular);
  - mensajes `aq:render`, `aq:focus`, `aq:ready`, `aq:rendered`, `aq:invalid` y `aq:pick`, solo del mismo origen.
- Imágenes: lado máximo de 2000 px, WebP con calidad 0,82 (JPEG si el navegador no genera WebP) y como máximo 2097152 bytes. La imagen al compartir se recorta a 1200 × 630. La ruta es `/uploads/<32 hex del sha256>.<webp|jpg|png>`, la misma que calcula `server/images.js`.
- Borrador: en `localStorage`, clave `aquaswim-panel-borrador`. Las imágenes pendientes van en la base IndexedDB `aquaswim-panel`, almacén `imagenes`.
- Publicación: consulta el estado cada 5000 ms, durante 300000 ms como máximo.
- Usuarios de desarrollo: `admin` / `panel-de-prueba` (administrador) y `editor` / `editor-de-prueba` (editor).
- CSP de `/admin`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' blob: data:; frame-src 'self' https://www.google.com; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'`.

---

## Mapa de archivos

| Archivo | Responsabilidad |
|---|---|
| `src/content/changes.js` (nuevo) | `changeSummary` y `countChanges`, compartidos por el servidor y el panel |
| `src/content/schema.js` (modificar) | `image()` acepta opciones; la imagen al compartir pide `crop: [1200, 630]` |
| `server/publish.js` (modificar) | Usa `changeSummary` de `src/content/changes.js` |
| `vite.config.js` (modificar) | Entradas `admin/index.html` y `admin/preview.html`, JSX de Preact, plugin de desarrollo |
| `vite-plugin-content.js` (modificar) | `closeBundle` solo en el build; inyecta el sprite en la vista previa |
| `vite-plugin-panel-dev.js` (nuevo) | En `npm run dev`: API simulada en `/api` y `/uploads` |
| `vercel.json` (modificar) | Reescritura de `/admin` y cabeceras de `/admin` |
| `admin/index.html`, `admin/preview.html` | Entradas del panel y de la vista previa |
| `admin/src/main.jsx`, `admin/src/app.jsx` | Arranque: inicio de sesión, cambio de contraseña o editor |
| `admin/src/styles.css` | Estilos del panel |
| `admin/src/lib/paths.js` | Leer y escribir el contenido por rutas |
| `admin/src/lib/content-tools.js` | Elementos nuevos, problemas por campo, qué abrir para una ruta |
| `admin/src/lib/editor-state.js` | Reductor del editor: publicado, borrador y versión de partida |
| `admin/src/lib/api.js` | Cliente de la API con `ApiError` |
| `admin/src/lib/draft.js` | Borrador en `localStorage` |
| `admin/src/lib/session.js` | `withSession`: vuelve a entrar y repite la acción |
| `admin/src/lib/format.js` | Fechas, contador de cambios y nombre del archivo del borrador |
| `admin/src/lib/images.js` | Reducir, recortar y convertir imágenes; ruta por hash |
| `admin/src/lib/image-store.js` | Imágenes pendientes en IndexedDB |
| `admin/src/lib/publisher.js` | Subir imágenes, publicar, esperar el despliegue, traducir errores |
| `admin/src/preview/protocol.js` | Mensajes entre el panel y la vista previa |
| `admin/src/preview/prepare.js` | Imágenes pendientes como `blob:` e índices de secciones visibles |
| `admin/src/preview/preview.js`, `preview.css` | Página de vista previa |
| `admin/src/components/*.jsx` | Interfaz: barra superior, secciones, formularios, vista previa y ventanas |
| `tests/fakes/github.js` (modificar) | `fileBytes(path)` para servir `/uploads` en desarrollo |
| `tests/fakes/backend.js` (nuevo) | API con Redis y GitHub falsos, usuarios de prueba y despliegue simulado |
| `tests/fakes/image-store.js` (nuevo) | Almacén de imágenes en memoria para las pruebas |
| `tests/admin/*.test.js` | Pruebas de los módulos puros del panel |
| `tests/build.test.js` | El build genera el panel separado de la página pública |
| `tests/e2e/panel.e2e.js` | Pruebas de punta a punta con Chrome |

---

### Task 1: Cambios compartidos y recorte de la imagen social

El panel necesita contar "N cambios sin publicar" con la misma regla con que el servidor resume una publicación. Por eso `changeSummary` pasa de `server/publish.js` a un módulo compartido. Además, la imagen al compartir declara el tamaño exacto al que el panel la recortará.

**Files:**
- Create: `src/content/changes.js`
- Modify: `server/publish.js`, `src/content/schema.js`
- Test: `tests/content/changes.test.js`, `tests/content/schema.test.js`

**Interfaces:**
- Consumes: `normalizeContent(content)` y `sectionDefinition(type)` de `src/content/schema.js`.
- Produces:
  - `changeSummary(before, after) → string[]`: los mismos nombres que hoy, y con `before` en `null` también funciona.
  - `countChanges(published, draft) → number`: normaliza los dos lados antes de comparar.
  - En el esquema, el campo `settings.seo.ogImage` tiene `crop: [1200, 630]`.
  - `server/publish.js` sigue exportando `changeSummary`.

- [ ] **Step 1: Write the failing tests**

Crea `tests/content/changes.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeSummary, countChanges } from '../../src/content/changes.js';
import { loadSite, section } from '../helpers.js';

test('countChanges da 0 si el contenido es el mismo', () => {
  assert.equal(countChanges(loadSite(), loadSite()), 0);
});

test('countChanges ignora espacios sobrantes y saltos de línea de Windows', () => {
  const draft = loadSite();
  section(draft, 'hero').eyebrow += '   ';
  section(draft, 'hero').lead = section(draft, 'hero').lead.replace(/\n/g, '\r\n');
  assert.equal(countChanges(loadSite(), draft), 0);
});

test('countChanges cuenta ajustes, cada sección cambiada y el orden', () => {
  const draft = loadSite();
  draft.settings.footer.tagline = 'Otra frase';
  section(draft, 'team').subtitle = 'Otro subtítulo';
  section(draft, 'reels').visible = false;
  const [hero, ...rest] = draft.sections;
  draft.sections = [hero, ...rest.reverse()];
  const summary = changeSummary(loadSite(), draft);
  assert.equal(countChanges(loadSite(), draft), 4);
  for (const label of ['Ajustes generales', 'Equipo', 'Videos', 'Orden de las secciones']) {
    assert.ok(summary.includes(label), label);
  }
});

test('changeSummary sin versión anterior nombra todo lo que hay', () => {
  const summary = changeSummary(null, loadSite());
  assert.equal(summary[0], 'Ajustes generales');
  assert.ok(summary.includes('Portada'));
  assert.ok(summary.includes('Orden de las secciones'));
});
```

Agrega al final de `tests/content/schema.test.js`:

```js
test('la imagen al compartir se recorta a 1200 × 630', () => {
  const seo = SETTINGS_FIELDS.find((field) => field.key === 'seo');
  const ogImage = seo.fields.find((field) => field.key === 'ogImage');
  assert.deepEqual(ogImage.crop, [1200, 630]);
  assert.equal(ogImage.type, 'image');
  assert.equal(ogImage.required, true);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/content/changes.test.js tests/content/schema.test.js`
Expected: FAIL. `changes.test.js` no encuentra `src/content/changes.js` y la prueba nueva del esquema falla porque `ogImage.crop` es `undefined`.

- [ ] **Step 3: Create `src/content/changes.js`**

```js
/*
  Qué cambió entre dos versiones del contenido. Lo usan el servidor (mensaje
  del commit e historial de publicaciones) y el panel (el contador "N cambios
  sin publicar"). No depende del DOM ni de Node.
*/
import { normalizeContent, sectionDefinition } from './schema.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const labelOf = (type) => sectionDefinition(type)?.label ?? String(type);

/** Nombres de lo que cambió: ajustes generales, cada sección cambiada y el orden. */
export function changeSummary(before, after) {
  const labels = [];
  if (!same(before?.settings, after.settings)) labels.push('Ajustes generales');
  const previous = new Map((before?.sections ?? []).map((item) => [item?.type, item]));
  for (const item of after.sections) {
    if (!same(previous.get(item.type), item)) labels.push(labelOf(item.type));
  }
  const order = (content) => (content?.sections ?? []).map((item) => item?.type).join();
  if (order(before) !== order(after)) labels.push('Orden de las secciones');
  return labels;
}

/** Cantidad de cambios del borrador frente a lo publicado; ignora espacios sobrantes. */
export const countChanges = (published, draft) =>
  changeSummary(normalizeContent(published), normalizeContent(draft)).length;
```

- [ ] **Step 4: Use it from `server/publish.js`**

En `server/publish.js`, reemplaza:

```js
import {
  normalizeContent, validateContent, collectImages, serializeContent, sectionDefinition
} from '../src/content/schema.js';
import { renderPage } from '../src/render/index.js';
```

por:

```js
import { normalizeContent, validateContent, collectImages, serializeContent } from '../src/content/schema.js';
import { changeSummary } from '../src/content/changes.js';
import { renderPage } from '../src/render/index.js';
```

Borra la función `changeSummary` completa: el comentario `/** Nombres de lo que cambió entre dos versiones del contenido, para el commit y el historial. */` y su cuerpo. La constante `same` se queda, porque `publish()` la usa. Justo después de las constantes (`conflict`), agrega:

```js
// El resumen vive en src/content/changes.js porque el panel cuenta los cambios igual.
export { changeSummary };
```

- [ ] **Step 5: Declare the crop in `src/content/schema.js`**

Reemplaza:

```js
const image = (key, label) => ({ key, type: 'image', label, required: true });
```

por:

```js
const image = (key, label, options = {}) => ({ key, type: 'image', label, required: true, ...options });
```

Y reemplaza:

```js
    image('ogImage', 'Imagen al compartir (1200 × 630)'),
```

por:

```js
    image('ogImage', 'Imagen al compartir (1200 × 630)', { crop: [1200, 630] }),
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS, todas. `tests/server/publish.test.js` sigue importando `changeSummary` de `server/publish.js`.

- [ ] **Step 7: Commit**

```bash
git add src/content/changes.js src/content/schema.js server/publish.js tests/content/changes.test.js tests/content/schema.test.js
git commit -m "Comparte el resumen de cambios y pide recortar la imagen social a 1200 × 630"
```

---

### Task 2: Entrada del panel en Vite y cabeceras en Vercel

**Files:**
- Modify: `package.json` (por `npm install`), `vite.config.js`, `vite-plugin-content.js`, `vercel.json`, `tests/vercel-config.test.js`, `tests/vite-plugin-content.test.js`
- Create: `admin/index.html`, `admin/src/main.jsx`, `tests/build.test.js`

**Interfaces:**
- Consumes: el plugin por defecto de `vite-plugin-content.js`.
- Produces:
  - `/admin/` sirve `admin/index.html`, que monta en `#app` lo que exporte `admin/src/main.jsx`.
  - `vite.config.js` exporta la configuración. Tiene `build.rollupOptions.input` con `main` y `admin`, que la Task 8 amplía con `preview`, y la lista `plugins`, que la Task 3 amplía.
  - En `vite-plugin-content.js`, `closeBundle` solo actúa con `command === 'build'`.

- [ ] **Step 1: Install Preact**

Run: `npm install preact@^11.3.0`
Expected: `package.json` gana `"dependencies": { "preact": "^11.3.0" }` y `package-lock.json` se actualiza.

- [ ] **Step 2: Write the failing tests**

En `tests/vercel-config.test.js`, reemplaza la prueba `'vercel.json reescribe /api/<ruta> y /api/<ruta>/<id> a la función única'` por:

```js
test('vercel.json sirve el panel en /admin y reescribe la API a la función única', () => {
  assert.deepEqual(config.rewrites, [
    { source: '/admin', destination: '/admin/index.html' },
    { source: '/api/:route', destination: '/api?route=:route' },
    { source: '/api/:route/:id', destination: '/api?route=:route&id=:id' }
  ]);
});
```

y agrega al final:

```js
test('el panel no se indexa y tiene una CSP estricta que permite su vista previa', () => {
  const admin = headersFor('/admin/:path*');
  assert.equal(admin['X-Robots-Tag'], 'noindex, nofollow');
  assert.equal(admin['Referrer-Policy'], 'same-origin');
  assert.equal(
    admin['Content-Security-Policy'],
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' blob: data:; frame-src 'self' https://www.google.com; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"
  );
});
```

En `tests/vite-plugin-content.test.js`, cambia la primera línea de imports de `node:fs` y agrega imports, para que el encabezado quede así:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import contentPlugin, { loadContent, injectContent, stampSitemap, HEAD_MARK, BODY_MARK } from '../vite-plugin-content.js';
import { loadSite } from './helpers.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
```

y agrega al final:

```js
const pluginFor = (command, outDir = 'dist') => {
  const plugin = contentPlugin();
  plugin.configResolved({ root: ROOT, build: { outDir }, command });
  return plugin;
};

test('el plugin solo inyecta el contenido en la página pública', () => {
  const plugin = pluginFor('build');
  const html = '<html><body><div id="app"></div></body></html>';
  assert.equal(plugin.transformIndexHtml.handler(html, { path: '/admin/index.html' }), html);
  const page = plugin.transformIndexHtml.handler(`<head>${HEAD_MARK}</head><body>${BODY_MARK}</body>`, { path: '/index.html' });
  assert.ok(page.includes('<main id="contenido">'));
});

test('closeBundle fecha el sitemap solo al compilar', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'aquaswim-'));
  const sitemap = join(outDir, 'sitemap.xml');
  writeFileSync(sitemap, '<lastmod>2000-01-01</lastmod>');
  pluginFor('serve', outDir).closeBundle();
  assert.equal(readFileSync(sitemap, 'utf8'), '<lastmod>2000-01-01</lastmod>');
  pluginFor('build', outDir).closeBundle();
  assert.equal(readFileSync(sitemap, 'utf8'), `<lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>`);
});
```

Crea `tests/build.test.js`:

```js
/*
  Compila el sitio y el panel en una carpeta temporal. El panel debe quedar
  separado: la página pública no carga ningún script del panel.
*/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const scriptsOf = (html) => new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map((match) => match[1]));

test('el build genera el panel sin mezclar sus scripts con la página pública', async () => {
  const outDir = mkdtempSync(join(tmpdir(), 'aquaswim-build-'));
  await build({ root: ROOT, logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  const site = readFileSync(join(outDir, 'index.html'), 'utf8');
  const admin = readFileSync(join(outDir, 'admin/index.html'), 'utf8');
  assert.ok(site.includes('<main id="contenido">'));
  assert.ok(admin.includes('<div id="app"></div>'));
  assert.ok(admin.includes('noindex, nofollow'));
  const siteScripts = scriptsOf(site);
  assert.ok(siteScripts.size > 0);
  for (const file of scriptsOf(admin)) assert.ok(!siteScripts.has(file), `${file} se carga también en la página pública`);
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `node --test tests/vercel-config.test.js tests/vite-plugin-content.test.js tests/build.test.js`
Expected: FAIL:
- las reescrituras no incluyen `/admin`;
- no existe la regla `/admin/:path*`;
- `closeBundle` con `'serve'` sí cambia la fecha;
- el build no genera `admin/index.html`.

- [ ] **Step 4: Create the panel entry**

Crea `admin/index.html`:

```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Panel de Aquaswim</title>
    <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml" />
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/admin/src/main.jsx"></script>
  </body>
</html>
```

Crea `admin/src/main.jsx` (la Task 9 lo reemplaza por el panel completo):

```jsx
import { render } from 'preact';

render(<p class="boot">Cargando el panel…</p>, document.getElementById('app'));
```

- [ ] **Step 5: Configure Vite**

Reemplaza `vite.config.js` completo por:

```js
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import content from './vite-plugin-content.js';

const page = (path) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  // Solo el panel (admin/) usa JSX. Preact con el JSX automático de esbuild.
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  optimizeDeps: { include: ['preact', 'preact/hooks', 'preact/jsx-runtime', 'preact/jsx-dev-runtime'] },
  build: {
    // Con dos entradas, Vite pondría el polyfill de modulepreload en un chunk compartido
    // entre la página pública y el panel. La página pública no usa import() dinámico.
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        main: page('./index.html'),
        admin: page('./admin/index.html')
      }
    }
  },
  plugins: [content()]
});
```

- [ ] **Step 6: Limit `closeBundle` to the build**

En `vite-plugin-content.js`:
- Reemplaza `  let outDir;\n  let contentFile;` por `  let outDir;\n  let contentFile;\n  let command;`.
- Dentro de `configResolved`, agrega como última línea `      command = config.command;`.
- Reemplaza la primera línea del cuerpo de `closeBundle()`, `      const sitemap = join(outDir, 'sitemap.xml');`, por:

```js
      // En desarrollo Vite también puede llamar a closeBundle al cerrar: ahí no hay sitemap que fechar.
      if (command !== 'build') return;
      const sitemap = join(outDir, 'sitemap.xml');
```

- [ ] **Step 7: Add the Vercel rewrite and headers**

En `vercel.json`, agrega como primer elemento de `rewrites`:

```json
    { "source": "/admin", "destination": "/admin/index.html" },
```

y agrega como último elemento de `headers` (después de la regla `/api/:path*`):

```json
    {
      "source": "/admin/:path*",
      "headers": [
        { "key": "X-Robots-Tag", "value": "noindex, nofollow" },
        { "key": "Referrer-Policy", "value": "same-origin" },
        { "key": "Content-Security-Policy", "value": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' blob: data:; frame-src 'self' https://www.google.com; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'" }
      ]
    }
```

- [ ] **Step 8: Run the tests and the build**

Run: `npm test`
Expected: PASS, todas.

Run: `npm run build`
Expected:
- termina sin errores;
- `dist/admin/index.html` existe;
- `dist/index.html` no menciona `admin`.

- [ ] **Step 9: Commit**

```bash
git add package.json package-lock.json vite.config.js vite-plugin-content.js vercel.json admin/index.html admin/src/main.jsx tests/vercel-config.test.js tests/vite-plugin-content.test.js tests/build.test.js
git commit -m "Agrega la entrada del panel en /admin con Preact y sus cabeceras en Vercel"
```

---

### Task 3: API simulada para desarrollo

`npm run dev` sirve el panel con la API real de `server/app.js`, pero sobre Redis y GitHub en memoria. No necesita credenciales. Las pruebas de punta a punta usan este mismo modo.

**Files:**
- Modify: `tests/fakes/github.js`, `vite.config.js`
- Create: `tests/fakes/backend.js`, `vite-plugin-panel-dev.js`
- Test: `tests/vite-plugin-panel-dev.test.js`

**Interfaces:**
- Consumes:
  - `createApp({ redis, github, branch })` de `server/app.js`;
  - `createUserStore(redis)` de `server/users.js`;
  - `createFakeRedis()` de `tests/fakes/redis.js`;
  - `createSiteRepo()` de `tests/fakes/github.js`.
- Produces:
  - `DEV_USERS = { admin: { username, name, role, password }, editor: {…} }`.
  - `createDevBackend({ deployDelayMs = 1500 }) → Promise<{ handle, github, redis }>`. Cada commit publicado pasa a `pending` y, tras `deployDelayMs`, a `success`.
  - El repositorio falso gana `fileBytes(path) → Buffer | null`.
  - `toWebRequest(req) → Promise<Request>` y `sendWebResponse(res, response) → Promise<void>`.
  - El plugin por defecto `panelDev()` (`apply: 'serve'`) atiende `/api/*` y `GET /uploads/<hash>.<ext>`.

- [ ] **Step 1: Write the failing tests**

Crea `tests/vite-plugin-panel-dev.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { toWebRequest, sendWebResponse } from '../vite-plugin-panel-dev.js';
import { createDevBackend, DEV_USERS } from './fakes/backend.js';

const nodeRequest = (method, url, headers, body) =>
  Object.assign(Readable.from(body ? [Buffer.from(body)] : []), { method, url, headers });

test('toWebRequest copia método, URL, cabeceras y cuerpo', async () => {
  const request = await toWebRequest(nodeRequest('POST', '/api/session?x=1', {
    host: 'localhost:5173',
    origin: 'http://localhost:5173',
    'content-type': 'application/json',
    connection: 'keep-alive'
  }, '{"a":1}'));
  assert.equal(request.url, 'http://localhost:5173/api/session?x=1');
  assert.equal(request.method, 'POST');
  assert.equal(request.headers.get('origin'), 'http://localhost:5173');
  assert.equal(request.headers.get('connection'), null);
  assert.deepEqual(await request.json(), { a: 1 });
});

test('toWebRequest no lee cuerpo en GET', async () => {
  const request = await toWebRequest(nodeRequest('GET', '/api/content', { host: 'localhost:5173', cookie: 'aq_session=x' }));
  assert.equal(request.method, 'GET');
  assert.equal(request.body, null);
  assert.equal(request.headers.get('cookie'), 'aq_session=x');
});

test('sendWebResponse copia estado, cabeceras, varias cookies y cuerpo', async () => {
  const headers = new Headers({ 'content-type': 'application/json' });
  headers.append('set-cookie', 'a=1');
  headers.append('set-cookie', 'b=2');
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    end(body) { this.body = body; }
  };
  await sendWebResponse(res, new Response('{"ok":true}', { status: 201, headers }));
  assert.equal(res.statusCode, 201);
  assert.equal(res.headers['content-type'], 'application/json');
  assert.deepEqual(res.headers['set-cookie'], ['a=1', 'b=2']);
  assert.equal(res.body.toString(), '{"ok":true}');
});

test('el backend de desarrollo permite entrar, publicar y simula el despliegue', async () => {
  const { handle, github } = await createDevBackend({ deployDelayMs: 0 });
  const origin = 'http://localhost:5173';
  const login = await handle(new Request(`${origin}/api/session`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ username: DEV_USERS.admin.username, password: DEV_USERS.admin.password })
  }));
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const get = (path) => handle(new Request(`${origin}${path}`, { headers: { cookie } }));

  const { content, commit } = await (await get('/api/content')).json();
  content.sections[0].eyebrow = 'Otro antetítulo';
  const published = await (await handle(new Request(`${origin}/api/publish`, {
    method: 'POST',
    headers: { origin, cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ content, baseCommit: commit, images: [] })
  }))).json();
  assert.equal(published.status, 'published');

  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal((await (await get(`/api/publish/${published.commit}`)).json()).state, 'ready');
  assert.match(github.fileBytes('content/site.json').toString('utf8'), /Otro antetítulo/);
  assert.equal(github.fileBytes('public/uploads/no-existe.webp'), null);
});

test('el editor de desarrollo también puede entrar', async () => {
  const { handle } = await createDevBackend({ deployDelayMs: 0 });
  const origin = 'http://localhost:5173';
  const response = await handle(new Request(`${origin}/api/session`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ username: DEV_USERS.editor.username, password: DEV_USERS.editor.password })
  }));
  assert.equal((await response.json()).user.role, 'editor');
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/vite-plugin-panel-dev.test.js`
Expected: FAIL: no existen `vite-plugin-panel-dev.js` ni `tests/fakes/backend.js`.

- [ ] **Step 3: Add `fileBytes` to the fake GitHub**

En `tests/fakes/github.js`, dentro de `/* Ayudas para las pruebas */`, justo después de `commitInfo: (sha) => commits.get(sha),`, agrega:

```js
    /** Bytes de un archivo en la cabeza de la rama; el servidor de desarrollo sirve así /uploads. */
    fileBytes(path) {
      const commit = commits.get(refs.get(branch));
      const sha = trees.get(commit.tree).get(path);
      return sha ? blobs.get(sha) : null;
    },
```

- [ ] **Step 4: Create `tests/fakes/backend.js`**

```js
/*
  API del panel con Redis y GitHub falsos, para `npm run dev` y las pruebas de
  punta a punta. Arranca con el sitio actual, un administrador y un editor
  con contraseñas conocidas, y simula que Vercel despliega cada commit
  publicado: primero "building" y, tras deployDelayMs, "ready".
*/
import { createApp } from '../../server/app.js';
import { createUserStore } from '../../server/users.js';
import { createFakeRedis } from './redis.js';
import { createSiteRepo } from './github.js';

export const DEV_USERS = {
  admin: { username: 'admin', name: 'Administración', role: 'admin', password: 'panel-de-prueba' },
  editor: { username: 'editor', name: 'Edición', role: 'editor', password: 'editor-de-prueba' }
};

export async function createDevBackend({ deployDelayMs = 1500 } = {}) {
  const redis = createFakeRedis();
  const github = createSiteRepo();
  const users = createUserStore(redis);
  for (const { username, name, role, password } of Object.values(DEV_USERS)) {
    await users.create({ username, name, role });
    await users.setPassword(username, password);
  }

  const updateBranch = github.updateBranch;
  github.updateBranch = async (name, sha) => {
    await updateBranch(name, sha);
    github.setStatuses(sha, [{ context: 'Vercel', state: 'pending', targetUrl: null }]);
    setTimeout(() => github.setStatuses(sha, [{ context: 'Vercel', state: 'success', targetUrl: null }]), deployDelayMs);
  };

  return { handle: createApp({ redis, github, branch: 'main' }), github, redis };
}
```

- [ ] **Step 5: Create `vite-plugin-panel-dev.js`**

```js
/*
  Solo en `npm run dev`: monta la API del panel sobre Redis y GitHub falsos
  (tests/fakes/backend.js), así el panel se puede usar y probar sin
  credenciales. Nada de esto entra en el build ni en Vercel.

  Convierte la petición de Node en un Request web, llama a la API y copia la
  Response de vuelta. También sirve /uploads/<hash>.<ext>, que en producción
  sirve Vercel desde public/uploads/ después de publicar.
*/

const UPLOAD = /^\/uploads\/([0-9a-f]{32}\.(webp|jpg|png))$/;
const TYPES = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };
// Cabeceras propias de la conexión de Node, que no forman parte de la petición.
const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'http2-settings']);

export async function toWebRequest(req) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || HOP_BY_HOP.has(name)) continue;
    for (const item of Array.isArray(value) ? value : [value]) headers.append(name, item);
  }
  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    body = Buffer.concat(chunks);
  }
  return new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, { method: req.method, headers, body });
}

export async function sendWebResponse(res, response) {
  res.statusCode = response.status;
  response.headers.forEach((value, name) => {
    if (name !== 'set-cookie') res.setHeader(name, value);
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader('set-cookie', cookies);
  res.end(Buffer.from(await response.arrayBuffer()));
}

export default function panelDev() {
  let backend;
  return {
    name: 'aquaswim-panel-dev',
    apply: 'serve',
    configureServer(server) {
      backend ??= import('./tests/fakes/backend.js').then(async ({ createDevBackend, DEV_USERS }) => {
        const created = await createDevBackend();
        const { username, password } = DEV_USERS.admin;
        server.config.logger.info(`\n  Panel de prueba en /admin/ — usuario «${username}», contraseña «${password}»\n`);
        return created;
      });
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];
        try {
          if (pathname === '/api' || pathname.startsWith('/api/')) {
            const { handle } = await backend;
            return await sendWebResponse(res, await handle(await toWebRequest(req)));
          }
          const upload = UPLOAD.exec(pathname);
          if (upload && req.method === 'GET') {
            const bytes = (await backend).github.fileBytes(`public/uploads/${upload[1]}`);
            if (bytes) {
              res.setHeader('content-type', TYPES[upload[2]]);
              return res.end(bytes);
            }
          }
        } catch (error) {
          return next(error);
        }
        return next();
      });
    }
  };
}
```

- [ ] **Step 6: Register the plugin**

En `vite.config.js`:
- Agrega `import panelDev from './vite-plugin-panel-dev.js';` debajo del import de `content`.
- Cambia `plugins: [content()]` por `plugins: [content(), panelDev()]`.

- [ ] **Step 7: Run the tests and try it**

Run: `npm test`
Expected: PASS, todas.

Run: `npm run dev`. En otra terminal:
1. Ejecuta `curl -s -X POST http://localhost:5173/api/session -H "origin: http://localhost:5173" -H "content-type: application/json" -d "{\"username\":\"admin\",\"password\":\"panel-de-prueba\"}"`.
   Expected: `{"user":{"username":"admin",...}}`. La terminal de Vite muestra el aviso «Panel de prueba en /admin/».
2. Detén el servidor.

- [ ] **Step 8: Commit**

```bash
git add tests/fakes/github.js tests/fakes/backend.js vite-plugin-panel-dev.js vite.config.js tests/vite-plugin-panel-dev.test.js
git commit -m "Monta la API del panel con datos falsos en el servidor de desarrollo"
```

---

### Task 4: Estado del editor

Toda la lógica de edición es pura y se prueba sin navegador.

**Files:**
- Create: `admin/src/lib/paths.js`, `admin/src/lib/content-tools.js`, `admin/src/lib/editor-state.js`
- Test: `tests/admin/paths.test.js`, `tests/admin/content-tools.test.js`, `tests/admin/editor-state.test.js`

**Interfaces:**
- Consumes:
  - `countChanges` de `src/content/changes.js` (Task 1);
  - `SECTION_TYPES`, `SETTINGS_FIELDS` y `validateContent` de `src/content/schema.js`.
- Produces:
  - `paths.js`:
    - `pathKey(path)`, `parsePath(key)` y `getIn(value, path)`;
    - `setIn(value, path, next)` y `updateIn(value, path, fn)`, que devuelven copias;
    - `moveItem(list, from, to)` y `removeAt(list, index)`.
  - `content-tools.js`:
    - `newItem(fields)`;
    - `indexIssues({ errors, warnings }) → Map<pathKey, { errors: string[], warnings: string[] }>`;
    - `errorsUnder(issues, path) → number`;
    - `selectionFor(content, pathKey) → { kind: 'section', type } | { kind: 'settings', key } | null`.
  - `editor-state.js`:
    - `initialState`, `editorReducer(state, action)` y `pendingChanges(state) → number`;
    - el estado tiene la forma `{ published: { content, commit }, draft, baseCommit }`;
    - las acciones son `loaded { content, commit, stored }`, `edit { path, value }`, `listAdd { path, field }`, `listRemove { path, field, index }`, `listMove { path, from, to }`, `sectionMove { from, to }`, `sectionToggle { index }`, `discard`, `restore { content }`, `accepted { content, commit }` y `reloaded { content, commit }`.
  - En el panel, una selección de sección guarda el **tipo**, no la posición, para seguir apuntando a la misma sección después de reordenar.

- [ ] **Step 1: Write the failing tests**

Crea `tests/admin/paths.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathKey, parsePath, getIn, setIn, updateIn, moveItem, removeAt } from '../../admin/src/lib/paths.js';

test('pathKey y parsePath convierten entre arreglo y texto con puntos', () => {
  assert.equal(pathKey(['sections', 2, 'items', 0, 'name']), 'sections.2.items.0.name');
  assert.deepEqual(parsePath('sections.2.items.0.name'), ['sections', 2, 'items', 0, 'name']);
  assert.deepEqual(parsePath(''), []);
});

test('getIn lee una ruta y devuelve undefined si no existe', () => {
  const value = { a: [{ b: 1 }] };
  assert.equal(getIn(value, ['a', 0, 'b']), 1);
  assert.equal(getIn(value, ['a', 3, 'b']), undefined);
});

test('setIn devuelve una copia, no toca el original y comparte lo que no cambió', () => {
  const original = { a: [{ b: 1 }, { b: 2 }], c: { d: 3 } };
  const next = setIn(original, ['a', 1, 'b'], 5);
  assert.deepEqual(next, { a: [{ b: 1 }, { b: 5 }], c: { d: 3 } });
  assert.equal(original.a[1].b, 2);
  assert.ok(Array.isArray(next.a));
  assert.equal(next.c, original.c);
  assert.equal(next.a[0], original.a[0]);
});

test('updateIn aplica una función al valor de la ruta', () => {
  assert.deepEqual(updateIn({ n: [1, 2] }, ['n'], (list) => [...list, 3]), { n: [1, 2, 3] });
});

test('moveItem mueve sin modificar e ignora movimientos fuera de rango', () => {
  const list = ['a', 'b', 'c'];
  assert.deepEqual(moveItem(list, 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(moveItem(list, 2, 1), ['a', 'c', 'b']);
  assert.equal(moveItem(list, 0, 3), list);
  assert.equal(moveItem(list, 1, 1), list);
  assert.deepEqual(list, ['a', 'b', 'c']);
});

test('removeAt quita un elemento por posición', () => {
  assert.deepEqual(removeAt(['a', 'b', 'c'], 1), ['a', 'c']);
});
```

Crea `tests/admin/content-tools.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTION_TYPES, PROGRAM_ICONS, validateContent } from '../../src/content/schema.js';
import { newItem, indexIssues, errorsUnder, selectionFor } from '../../admin/src/lib/content-tools.js';
import { loadSite, section, sectionIndex } from '../helpers.js';

const programFields = SECTION_TYPES.programs.fields.find((field) => field.key === 'items').fields;

test('newItem arma un elemento vacío con la forma del esquema', () => {
  assert.deepEqual(newItem(programFields), {
    name: '', tagline: '', description: '', image: '', imageAlt: '',
    icon: Object.keys(PROGRAM_ICONS)[0], formUrl: '', actionLabel: ''
  });
});

test('newItem llena grupos y casillas', () => {
  const item = newItem(SECTION_TYPES.hero.fields);
  assert.deepEqual(item.nav, { label: '', main: false, footer: false });
  assert.deepEqual(item.primaryCta, { label: '', href: '' });
});

test('un programa nuevo no es válido hasta completarlo', () => {
  const content = loadSite();
  section(content, 'programs').items.push(newItem(programFields));
  const index = sectionIndex(content, 'programs');
  const last = section(content, 'programs').items.length - 1;
  const paths = validateContent(content).errors.map((issue) => issue.path);
  assert.ok(paths.includes(`sections.${index}.items.${last}.name`));
  assert.ok(paths.includes(`sections.${index}.items.${last}.image`));
});

test('indexIssues agrupa errores y advertencias por ruta', () => {
  const issues = indexIssues({
    errors: [{ path: 'a.b', message: 'x' }, { path: 'a.b', message: 'y' }],
    warnings: [{ path: 'a.c', message: 'z' }]
  });
  assert.deepEqual(issues.get('a.b'), { errors: ['x', 'y'], warnings: [] });
  assert.deepEqual(issues.get('a.c'), { errors: [], warnings: ['z'] });
});

test('errorsUnder cuenta los errores de una ruta y de lo que tiene dentro', () => {
  const issues = indexIssues({
    errors: [
      { path: 'sections.2', message: '1' },
      { path: 'sections.2.items.0.name', message: '2' },
      { path: 'sections.20.title', message: '3' }
    ],
    warnings: [{ path: 'sections.2.title', message: 'advertencia' }]
  });
  assert.equal(errorsUnder(issues, ['sections', 2]), 2);
  assert.equal(errorsUnder(issues, ['sections', 20]), 1);
  assert.equal(errorsUnder(issues, ['settings']), 0);
});

test('selectionFor dice qué sección o grupo de ajustes abrir para una ruta', () => {
  const content = loadSite();
  assert.deepEqual(selectionFor(content, 'sections.2.items.0.name'), { kind: 'section', type: content.sections[2].type });
  assert.deepEqual(selectionFor(content, 'settings.seo.description'), { kind: 'settings', key: 'seo' });
  assert.equal(selectionFor(content, ''), null);
  assert.equal(selectionFor(content, 'sections'), null);
  assert.equal(selectionFor(content, 'sections.99.title'), null);
});
```

Crea `tests/admin/editor-state.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTION_TYPES } from '../../src/content/schema.js';
import { editorReducer, initialState, pendingChanges } from '../../admin/src/lib/editor-state.js';
import { loadSite, sectionIndex } from '../helpers.js';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const C = 'c'.repeat(40);
const programsList = SECTION_TYPES.programs.fields.find((field) => field.key === 'items');
const loaded = (stored = null) => editorReducer(initialState, { type: 'loaded', content: loadSite(), commit: A, stored });
const edit = (state, path, value) => editorReducer(state, { type: 'edit', path, value });

test('al cargar sin borrador guardado, el borrador es lo publicado', () => {
  const state = loaded();
  assert.deepEqual(state.draft, state.published.content);
  assert.equal(state.published.commit, A);
  assert.equal(state.baseCommit, A);
  assert.equal(pendingChanges(state), 0);
});

test('al cargar con un borrador guardado, se recupera con su versión de partida', () => {
  const content = loadSite();
  content.sections[0].eyebrow = 'Guardado';
  const state = loaded({ content, baseCommit: B });
  assert.equal(state.draft.sections[0].eyebrow, 'Guardado');
  assert.equal(state.baseCommit, B);
  assert.equal(pendingChanges(state), 1);
});

test('edit cambia un campo del borrador sin tocar lo publicado', () => {
  const state = edit(loaded(), ['sections', 0, 'eyebrow'], 'Nuevo');
  assert.equal(state.draft.sections[0].eyebrow, 'Nuevo');
  assert.notEqual(state.published.content.sections[0].eyebrow, 'Nuevo');
  assert.equal(pendingChanges(state), 1);
});

test('las listas respetan su mínimo y su máximo', () => {
  let state = loaded();
  const index = sectionIndex(state.draft, 'programs');
  const path = ['sections', index, 'items'];
  const count = () => state.draft.sections[index].items.length;
  while (count() < programsList.max) state = editorReducer(state, { type: 'listAdd', path, field: programsList });
  assert.equal(editorReducer(state, { type: 'listAdd', path, field: programsList }), state);
  while (count() > programsList.min) state = editorReducer(state, { type: 'listRemove', path, field: programsList, index: 0 });
  assert.equal(editorReducer(state, { type: 'listRemove', path, field: programsList, index: 0 }), state);
});

test('listAdd agrega un elemento vacío al final y listMove reordena', () => {
  let state = loaded();
  const index = sectionIndex(state.draft, 'programs');
  const path = ['sections', index, 'items'];
  const before = state.draft.sections[index].items.map((item) => item.name);
  state = editorReducer(state, { type: 'listAdd', path, field: programsList });
  assert.equal(state.draft.sections[index].items.at(-1).name, '');
  state = editorReducer(loaded(), { type: 'listMove', path, from: 0, to: 1 });
  assert.deepEqual(state.draft.sections[index].items.map((item) => item.name), [before[1], before[0], ...before.slice(2)]);
});

test('la portada no se mueve ni se oculta; las demás secciones sí', () => {
  const state = loaded();
  assert.equal(editorReducer(state, { type: 'sectionMove', from: 0, to: 2 }), state);
  assert.equal(editorReducer(state, { type: 'sectionMove', from: 2, to: 0 }), state);
  assert.equal(editorReducer(state, { type: 'sectionToggle', index: 0 }), state);
  const moved = editorReducer(state, { type: 'sectionMove', from: 1, to: 3 });
  assert.equal(moved.draft.sections[3].type, state.draft.sections[1].type);
  const hidden = editorReducer(state, { type: 'sectionToggle', index: 2 });
  assert.equal(hidden.draft.sections[2].visible, false);
  assert.equal(editorReducer(hidden, { type: 'sectionToggle', index: 2 }).draft.sections[2].visible, true);
});

test('descartar vuelve a lo publicado y a su versión', () => {
  const content = loadSite();
  content.sections[0].eyebrow = 'Guardado';
  const state = editorReducer(loaded({ content, baseCommit: B }), { type: 'discard' });
  assert.equal(state.draft, state.published.content);
  assert.equal(state.baseCommit, A);
});

test('restaurar reemplaza el borrador y mantiene la versión de partida', () => {
  const old = loadSite();
  old.sections[0].eyebrow = 'De antes';
  const state = editorReducer(loaded(), { type: 'restore', content: old });
  assert.equal(state.draft.sections[0].eyebrow, 'De antes');
  assert.equal(state.baseCommit, A);
  assert.equal(pendingChanges(state), 1);
});

test('accepted toma lo enviado como publicado y su commit como versión de partida', () => {
  let state = edit(loaded(), ['sections', 0, 'eyebrow'], 'Nuevo');
  const sent = state.draft;
  state = edit(state, ['sections', 0, 'lead'], 'Editado mientras se publicaba');
  state = editorReducer(state, { type: 'accepted', content: sent, commit: C });
  assert.equal(state.published.content, sent);
  assert.equal(state.published.commit, C);
  assert.equal(state.baseCommit, C);
  assert.equal(state.draft.sections[0].lead, 'Editado mientras se publicaba');
  assert.equal(pendingChanges(state), 1);
});

test('reloaded reemplaza lo publicado y el borrador por la versión nueva', () => {
  const fresh = loadSite();
  fresh.sections[0].eyebrow = 'Versión de otra persona';
  const state = editorReducer(edit(loaded(), ['sections', 0, 'eyebrow'], 'Mío'), { type: 'reloaded', content: fresh, commit: C });
  assert.equal(state.draft, fresh);
  assert.equal(state.published.commit, C);
  assert.equal(state.baseCommit, C);
  assert.equal(pendingChanges(state), 0);
});

test('una acción desconocida es un error de programación', () => {
  assert.throws(() => editorReducer(loaded(), { type: 'otra' }), /Acción desconocida: otra/);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/admin/paths.test.js tests/admin/content-tools.test.js tests/admin/editor-state.test.js`
Expected: FAIL: no existen los módulos de `admin/src/lib/`.

- [ ] **Step 3: Create `admin/src/lib/paths.js`**

```js
/*
  Rutas dentro del contenido: arreglos de claves e índices, como
  ['sections', 2, 'items', 0, 'name']. pathKey las escribe con puntos, igual
  que las rutas de validateContent ("sections.2.items.0.name").
  Ninguna función modifica el original: devuelven copias.
*/

export const pathKey = (path) => path.join('.');

export const parsePath = (key) =>
  (key ? key.split('.').map((part) => (/^\d+$/.test(part) ? Number(part) : part)) : []);

export const getIn = (value, path) =>
  path.reduce((current, key) => (current === null || current === undefined ? undefined : current[key]), value);

export function setIn(value, path, next) {
  if (path.length === 0) return next;
  const [key, ...rest] = path;
  const child = setIn(value?.[key], rest, next);
  if (Array.isArray(value)) {
    const copy = [...value];
    copy[key] = child;
    return copy;
  }
  return { ...value, [key]: child };
}

export const updateIn = (value, path, update) => setIn(value, path, update(getIn(value, path)));

export function moveItem(list, from, to) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export const removeAt = (list, index) => list.filter((_, position) => position !== index);
```

- [ ] **Step 4: Create `admin/src/lib/content-tools.js`**

```js
/*
  Ayudas del editor que dependen del esquema: elementos nuevos de una lista,
  problemas de validación por campo y qué parte del panel abrir para una ruta.
*/
import { pathKey } from './paths.js';

/** Elemento vacío con la forma de los campos: textos vacíos, el primer ícono, casillas sin marcar. */
export function newItem(fields) {
  const item = {};
  for (const field of fields) {
    switch (field.type) {
      case 'boolean':
        item[field.key] = false;
        break;
      case 'icon':
        item[field.key] = Object.keys(field.options)[0];
        break;
      case 'group':
        item[field.key] = newItem(field.fields);
        break;
      case 'list':
        item[field.key] = Array.from({ length: field.min }, () => newItem(field.fields));
        break;
      default:
        item[field.key] = '';
    }
  }
  return item;
}

/** Problemas agrupados por ruta: 'sections.2.title' → { errors: [...], warnings: [...] }. */
export function indexIssues({ errors, warnings }) {
  const index = new Map();
  const slot = (path) => {
    if (!index.has(path)) index.set(path, { errors: [], warnings: [] });
    return index.get(path);
  };
  for (const { path, message } of errors) slot(path).errors.push(message);
  for (const { path, message } of warnings) slot(path).warnings.push(message);
  return index;
}

/** Cantidad de errores en una ruta o dentro de ella. */
export function errorsUnder(issues, path) {
  const key = pathKey(path);
  let count = 0;
  for (const [issuePath, { errors }] of issues) {
    if (issuePath === key || issuePath.startsWith(`${key}.`)) count += errors.length;
  }
  return count;
}

/** Qué abrir en el panel para una ruta de validación. Las secciones se eligen por tipo. */
export function selectionFor(content, path) {
  const [root, key] = path.split('.');
  if (root === 'sections' && /^\d+$/.test(key ?? '')) {
    const type = content.sections[Number(key)]?.type;
    return type ? { kind: 'section', type } : null;
  }
  if (root === 'settings' && key) return { kind: 'settings', key };
  return null;
}
```

- [ ] **Step 5: Create `admin/src/lib/editor-state.js`**

```js
/*
  Estado del editor como reductor puro: lo publicado, el borrador y la versión
  de partida (baseCommit) con la que se publicará. Aquí se respetan las reglas
  de estructura: la portada va primero y no se oculta; cada lista respeta su
  mínimo y su máximo.
*/
import { getIn, setIn, updateIn, moveItem, removeAt } from './paths.js';
import { newItem } from './content-tools.js';
import { countChanges } from '../../../src/content/changes.js';

export const initialState = { published: null, draft: null, baseCommit: null };

export function editorReducer(state, action) {
  switch (action.type) {
    case 'loaded': {
      const published = { content: action.content, commit: action.commit };
      return action.stored
        ? { published, draft: action.stored.content, baseCommit: action.stored.baseCommit }
        : { published, draft: action.content, baseCommit: action.commit };
    }
    case 'edit':
      return { ...state, draft: setIn(state.draft, action.path, action.value) };
    case 'listAdd': {
      const list = getIn(state.draft, action.path);
      if (list.length >= action.field.max) return state;
      return { ...state, draft: setIn(state.draft, action.path, [...list, newItem(action.field.fields)]) };
    }
    case 'listRemove': {
      const list = getIn(state.draft, action.path);
      if (list.length <= action.field.min) return state;
      return { ...state, draft: setIn(state.draft, action.path, removeAt(list, action.index)) };
    }
    case 'listMove':
      return { ...state, draft: updateIn(state.draft, action.path, (list) => moveItem(list, action.from, action.to)) };
    case 'sectionMove':
      if (action.from === 0 || action.to === 0) return state;
      return { ...state, draft: updateIn(state.draft, ['sections'], (list) => moveItem(list, action.from, action.to)) };
    case 'sectionToggle':
      if (action.index === 0) return state;
      return { ...state, draft: updateIn(state.draft, ['sections', action.index, 'visible'], (visible) => !visible) };
    case 'discard':
      return { ...state, draft: state.published.content, baseCommit: state.published.commit };
    case 'restore':
      return { ...state, draft: action.content };
    case 'accepted':
      return { published: { content: action.content, commit: action.commit }, draft: state.draft, baseCommit: action.commit };
    case 'reloaded':
      return { published: { content: action.content, commit: action.commit }, draft: action.content, baseCommit: action.commit };
    default:
      throw new Error(`Acción desconocida: ${action.type}`);
  }
}

/** Cambios del borrador frente a lo publicado. */
export const pendingChanges = (state) => countChanges(state.published.content, state.draft);
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS, todas.

- [ ] **Step 7: Commit**

```bash
git add admin/src/lib/paths.js admin/src/lib/content-tools.js admin/src/lib/editor-state.js tests/admin/paths.test.js tests/admin/content-tools.test.js tests/admin/editor-state.test.js
git commit -m "Agrega el estado del editor del panel y sus ayudas por rutas"
```

---

### Task 5: Cliente de la API, borrador y sesión

**Files:**
- Create: `admin/src/lib/api.js`, `admin/src/lib/draft.js`, `admin/src/lib/session.js`, `admin/src/lib/format.js`
- Test: `tests/admin/api.test.js`, `tests/admin/draft.test.js`, `tests/admin/session.test.js`, `tests/admin/format.test.js`

**Interfaces:**
- Consumes: el contrato de la API (spec, "Contrato de la API para el panel").
- Produces:
  - `api.js`:
    - `ApiError(status, message, { code, errors })`, `GENERIC_ERROR` y `OFFLINE_ERROR`;
    - `createApi({ fetch, base = '/api' })`, con los métodos `session()`, `login(u, p)`, `logout()`, `changePassword(actual, nueva)`, `content()`, `uploadImage(blob)`, `publish({ content, baseCommit, images })`, `deployStatus(commit)`, `history()`, `historyContent(commit)`, `users()`, `createUser({ username, name, role })`, `deleteUser(u)` y `resetPassword(u)`;
    - cada método devuelve el JSON de la respuesta o lanza `ApiError`. El estado es 0 si no hubo conexión, y el código es `'notJson'` si la respuesta no fue JSON.
  - `draft.js`: `DRAFT_KEY` y `createDraftStore(storage, key)`, con `load()`, `save({ content, baseCommit })` y `clear()`. `load()` devuelve `{ content, baseCommit, savedAt }` o `null`.
  - `session.js`: `withSession(action, relogin)` repite la acción una vez después de `relogin()` si la API respondió 401 `unauthenticated`.
  - `format.js`: `changesLabel(n)`, `formatDate(iso)` y `draftFileName(date)`.

- [ ] **Step 1: Write the failing tests**

Crea `tests/admin/api.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApi, ApiError, GENERIC_ERROR, OFFLINE_ERROR } from '../../admin/src/lib/api.js';

const jsonResponse = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

function fakeFetch(respond) {
  const calls = [];
  const fetch = async (url, options) => {
    calls.push({ url, ...options });
    return respond(url, options);
  };
  return { fetch, calls };
}

test('una petición JSON lleva método, ruta, cuerpo y la cookie del mismo origen', async () => {
  const { fetch, calls } = fakeFetch(() => jsonResponse(200, { user: { username: 'ana' } }));
  const api = createApi({ fetch });
  assert.deepEqual(await api.login('ana', 'secreta-123'), { user: { username: 'ana' } });
  assert.equal(calls[0].url, '/api/session');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].credentials, 'same-origin');
  assert.equal(calls[0].headers['content-type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].body), { username: 'ana', password: 'secreta-123' });
});

test('un GET no lleva cuerpo ni tipo de contenido', async () => {
  const { fetch, calls } = fakeFetch(() => jsonResponse(200, { content: {}, commit: 'x' }));
  await createApi({ fetch }).content();
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].url, '/api/content');
  assert.equal(calls[0].body, undefined);
  assert.deepEqual(calls[0].headers, {});
});

test('un error de la API trae su estado, su mensaje y la lista de errores', async () => {
  const { fetch } = fakeFetch(() => jsonResponse(422, { error: 'El contenido tiene errores.', errors: [{ path: 'a', message: 'b' }] }));
  const error = await createApi({ fetch }).publish({ content: {}, baseCommit: 'x', images: [] }).catch((failure) => failure);
  assert.ok(error instanceof ApiError);
  assert.equal(error.status, 422);
  assert.equal(error.message, 'El contenido tiene errores.');
  assert.equal(error.code, null);
  assert.deepEqual(error.errors, [{ path: 'a', message: 'b' }]);
});

test('el código del error se conserva', async () => {
  const { fetch } = fakeFetch(() => jsonResponse(409, { error: 'Alguien publicó cambios mientras editabas.', code: 'conflict' }));
  const error = await createApi({ fetch }).publish({ content: {}, baseCommit: 'x', images: [] }).catch((failure) => failure);
  assert.equal(error.code, 'conflict');
  assert.deepEqual(error.errors, []);
});

test('una respuesta que no es JSON da el mensaje genérico', async () => {
  const { fetch } = fakeFetch(() => new Response('<html>504</html>', { status: 504, headers: { 'content-type': 'text/html' } }));
  const error = await createApi({ fetch }).content().catch((failure) => failure);
  assert.equal(error.status, 504);
  assert.equal(error.message, GENERIC_ERROR);
  assert.equal(error.code, 'notJson');
});

test('sin conexión da un mensaje claro con estado 0', async () => {
  const fetch = async () => { throw new TypeError('Failed to fetch'); };
  const error = await createApi({ fetch }).session().catch((failure) => failure);
  assert.equal(error.status, 0);
  assert.equal(error.message, OFFLINE_ERROR);
  assert.equal(error.code, 'offline');
});

test('subir una imagen manda los bytes con su tipo', async () => {
  const { fetch, calls } = fakeFetch(() => jsonResponse(201, { path: '/uploads/x.webp', sha: 'y' }));
  const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' });
  assert.deepEqual(await createApi({ fetch }).uploadImage(blob), { path: '/uploads/x.webp', sha: 'y' });
  assert.equal(calls[0].url, '/api/images');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers['content-type'], 'image/webp');
  assert.equal(calls[0].body, blob);
});

test('los usuarios y las versiones van en la ruta', async () => {
  const { fetch, calls } = fakeFetch(() => jsonResponse(200, {}));
  const api = createApi({ fetch });
  await api.deleteUser('ana.maria');
  await api.resetPassword('ana.maria');
  await api.deployStatus('a'.repeat(40));
  await api.historyContent('b'.repeat(40));
  await api.createUser({ username: 'luis', name: 'Luis', role: 'editor' });
  assert.deepEqual(calls.map((call) => `${call.method} ${call.url}`), [
    'DELETE /api/users/ana.maria',
    'POST /api/users/ana.maria',
    `GET /api/publish/${'a'.repeat(40)}`,
    `GET /api/history/${'b'.repeat(40)}`,
    'POST /api/users'
  ]);
  assert.deepEqual(JSON.parse(calls[1].body), { action: 'resetPassword' });
  assert.deepEqual(JSON.parse(calls[4].body), { username: 'luis', name: 'Luis', role: 'editor' });
});
```

Crea `tests/admin/draft.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDraftStore, DRAFT_KEY } from '../../admin/src/lib/draft.js';
import { loadSite } from '../helpers.js';

const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
    map
  };
};

test('guarda, recupera y borra el borrador', () => {
  const storage = memoryStorage();
  const drafts = createDraftStore(storage);
  assert.equal(drafts.load(), null);
  drafts.save({ content: loadSite(), baseCommit: 'a'.repeat(40) });
  assert.ok(storage.map.has(DRAFT_KEY));
  const stored = drafts.load();
  assert.deepEqual(stored.content, loadSite());
  assert.equal(stored.baseCommit, 'a'.repeat(40));
  assert.match(stored.savedAt, /^\d{4}-\d{2}-\d{2}T/);
  drafts.clear();
  assert.equal(drafts.load(), null);
});

test('un borrador dañado o incompleto se ignora', () => {
  const storage = memoryStorage();
  const drafts = createDraftStore(storage);
  storage.setItem(DRAFT_KEY, '{no es json');
  assert.equal(drafts.load(), null);
  storage.setItem(DRAFT_KEY, JSON.stringify({ content: loadSite() }));
  assert.equal(drafts.load(), null);
  storage.setItem(DRAFT_KEY, JSON.stringify({ baseCommit: 'a' }));
  assert.equal(drafts.load(), null);
});

test('la clave es la del panel de Aquaswim', () => {
  assert.equal(DRAFT_KEY, 'aquaswim-panel-borrador');
});
```

Crea `tests/admin/session.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withSession } from '../../admin/src/lib/session.js';
import { ApiError } from '../../admin/src/lib/api.js';

const expired = () => new ApiError(401, 'Tu sesión venció. Vuelve a iniciar sesión.', { code: 'unauthenticated' });

test('repite la acción después de volver a entrar', async () => {
  let calls = 0;
  let logins = 0;
  const action = async () => {
    calls += 1;
    if (calls === 1) throw expired();
    return 'listo';
  };
  assert.equal(await withSession(action, async () => { logins += 1; }), 'listo');
  assert.equal(calls, 2);
  assert.equal(logins, 1);
});

test('otros errores no piden entrar', async () => {
  let logins = 0;
  const failure = new ApiError(403, 'Debes cambiar tu contraseña antes de continuar.', { code: 'mustChangePassword' });
  await assert.rejects(withSession(async () => { throw failure; }, async () => { logins += 1; }), failure);
  await assert.rejects(withSession(async () => { throw new ApiError(401, 'x', { code: 'invalidCredentials' }); }, async () => { logins += 1; }));
  assert.equal(logins, 0);
});

test('si la persona no vuelve a entrar, sale ese error', async () => {
  const cancelled = new ApiError(401, 'Inicia sesión para continuar.', { code: 'loginCancelled' });
  await assert.rejects(withSession(async () => { throw expired(); }, async () => { throw cancelled; }), cancelled);
});
```

Crea `tests/admin/format.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changesLabel, formatDate, draftFileName } from '../../admin/src/lib/format.js';

test('changesLabel cuenta los cambios en singular y plural', () => {
  assert.equal(changesLabel(0), 'Todo publicado');
  assert.equal(changesLabel(1), '1 cambio sin publicar');
  assert.equal(changesLabel(4), '4 cambios sin publicar');
});

test('formatDate muestra la fecha en español', () => {
  const text = formatDate('2026-12-18T15:30:00Z');
  assert.match(text, /2026/);
  assert.match(text, /dic/);
});

test('draftFileName usa la fecha del día', () => {
  assert.equal(draftFileName(new Date('2026-12-18T10:00:00Z')), 'borrador-aquaswim-2026-12-18.json');
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/admin/api.test.js tests/admin/draft.test.js tests/admin/session.test.js tests/admin/format.test.js`
Expected: FAIL: los módulos no existen.

- [ ] **Step 3: Create `admin/src/lib/api.js`**

```js
/*
  Cliente de la API del panel. Cada error llega como ApiError con el estado
  HTTP, el mensaje en español de la API y, si los hay, su código y los errores
  por campo. Una respuesta que no es JSON (un 504 de Vercel, la página de
  protección de despliegues) o la falta de conexión dan un mensaje genérico.
*/

export const GENERIC_ERROR = 'No se pudo completar. Inténtalo en unos minutos.';
export const OFFLINE_ERROR = 'No hay conexión. Revisa tu internet e inténtalo de nuevo.';

export class ApiError extends Error {
  constructor(status, message, { code = null, errors = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

const isJson = (response) => (response.headers.get('content-type') ?? '').includes('application/json');

export function createApi({ fetch, base = '/api' }) {
  async function request(method, path, { json, body, contentType } = {}) {
    const headers = {};
    if (json !== undefined) headers['content-type'] = 'application/json';
    else if (contentType) headers['content-type'] = contentType;
    let response;
    try {
      response = await fetch(`${base}/${path}`, {
        method,
        headers,
        body: json !== undefined ? JSON.stringify(json) : body,
        credentials: 'same-origin'
      });
    } catch {
      throw new ApiError(0, OFFLINE_ERROR, { code: 'offline' });
    }
    if (!isJson(response)) throw new ApiError(response.status, GENERIC_ERROR, { code: 'notJson' });
    let data;
    try {
      data = await response.json();
    } catch {
      throw new ApiError(response.status, GENERIC_ERROR, { code: 'notJson' });
    }
    if (!response.ok) {
      throw new ApiError(response.status, data.error || GENERIC_ERROR, { code: data.code ?? null, errors: data.errors ?? [] });
    }
    return data;
  }

  const user = (username) => `users/${encodeURIComponent(username)}`;

  return {
    session: () => request('GET', 'session'),
    login: (username, password) => request('POST', 'session', { json: { username, password } }),
    logout: () => request('DELETE', 'session'),
    changePassword: (currentPassword, newPassword) =>
      request('POST', 'password', { json: { currentPassword, newPassword } }),
    content: () => request('GET', 'content'),
    uploadImage: (blob) => request('POST', 'images', { body: blob, contentType: blob.type || 'application/octet-stream' }),
    publish: ({ content, baseCommit, images }) => request('POST', 'publish', { json: { content, baseCommit, images } }),
    deployStatus: (commit) => request('GET', `publish/${commit}`),
    history: () => request('GET', 'history'),
    historyContent: (commit) => request('GET', `history/${commit}`),
    users: () => request('GET', 'users'),
    createUser: ({ username, name, role }) => request('POST', 'users', { json: { username, name, role } }),
    deleteUser: (username) => request('DELETE', user(username)),
    resetPassword: (username) => request('POST', user(username), { json: { action: 'resetPassword' } })
  };
}
```

- [ ] **Step 4: Create `admin/src/lib/draft.js`**

```js
/*
  Borrador guardado en este navegador (localStorage): el contenido editado y
  la versión de partida. Sobrevive a cerrar la pestaña. El editor lo borra
  cuando ya no quedan cambios sin publicar.
*/
export const DRAFT_KEY = 'aquaswim-panel-borrador';

export function createDraftStore(storage, key = DRAFT_KEY) {
  return {
    load() {
      try {
        const stored = JSON.parse(storage.getItem(key));
        return stored && typeof stored.baseCommit === 'string' && stored.content ? stored : null;
      } catch {
        return null;
      }
    },
    save({ content, baseCommit }) {
      storage.setItem(key, JSON.stringify({ content, baseCommit, savedAt: new Date().toISOString() }));
    },
    clear() {
      storage.removeItem(key);
    }
  };
}
```

- [ ] **Step 5: Create `admin/src/lib/session.js`**

```js
/*
  Si la sesión vence a mitad de una acción, pide entrar otra vez (relogin) y
  repite la acción una vez. El borrador no se pierde en ningún momento.
*/
export async function withSession(action, relogin) {
  try {
    return await action();
  } catch (error) {
    if (error?.status !== 401 || error.code !== 'unauthenticated') throw error;
    await relogin();
    return action();
  }
}
```

- [ ] **Step 6: Create `admin/src/lib/format.js`**

```js
/* Textos con formato que muestra el panel. */

const DATE = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const formatDate = (iso) => DATE.format(new Date(iso));

export const changesLabel = (count) => {
  if (count === 0) return 'Todo publicado';
  return count === 1 ? '1 cambio sin publicar' : `${count} cambios sin publicar`;
};

export const draftFileName = (date = new Date()) => `borrador-aquaswim-${date.toISOString().slice(0, 10)}.json`;
```

- [ ] **Step 7: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS, todas.

- [ ] **Step 8: Commit**

```bash
git add admin/src/lib/api.js admin/src/lib/draft.js admin/src/lib/session.js admin/src/lib/format.js tests/admin/api.test.js tests/admin/draft.test.js tests/admin/session.test.js tests/admin/format.test.js
git commit -m "Agrega el cliente de la API del panel, el borrador local y el reingreso de sesión"
```

---

### Task 6: Imágenes en el navegador

**Files:**
- Create: `admin/src/lib/images.js`, `admin/src/lib/image-store.js`, `tests/fakes/image-store.js`
- Test: `tests/admin/images.test.js`

**Interfaces:**
- Consumes: `uploadPath(bytes, type)` de `server/images.js`, solo en la prueba, para comprobar que la ruta coincide.
- Produces:
  - `images.js`:
    - las constantes `MAX_SIDE` (2000), `QUALITY` (0.82), `MAX_UPLOAD_BYTES` (2097152) y `ACCEPTED_TYPES`;
    - `ImageError`;
    - `targetBox(width, height, { maxSide, crop }) → { sx, sy, sw, sh, width, height }`;
    - `uploadPathFor(bytes, mime) → Promise<'/uploads/<32 hex>.<ext>'>`;
    - `processImage(file, { crop }) → Promise<{ blob, path, width, height }>`, solo en el navegador.
  - `image-store.js`: `createImageStore(indexedDB = globalThis.indexedDB)`, con `put(path, blob)`, `get(path)`, `keys()`, `delete(path)` y `prune(keep: Set)`.
  - `tests/fakes/image-store.js`: `createMemoryImageStore(entries)`, con la misma interfaz y además `map`.

- [ ] **Step 1: Write the failing tests**

Crea `tests/admin/images.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { targetBox, uploadPathFor, MAX_SIDE, QUALITY, MAX_UPLOAD_BYTES } from '../../admin/src/lib/images.js';
import { uploadPath, MAX_IMAGE_BYTES } from '../../server/images.js';

test('los límites coinciden con la especificación y con el servidor', () => {
  assert.equal(MAX_SIDE, 2000);
  assert.equal(QUALITY, 0.82);
  assert.equal(MAX_UPLOAD_BYTES, MAX_IMAGE_BYTES);
});

test('targetBox reduce al lado máximo sin agrandar', () => {
  assert.deepEqual(targetBox(4000, 3000), { sx: 0, sy: 0, sw: 4000, sh: 3000, width: 2000, height: 1500 });
  assert.deepEqual(targetBox(1000, 3000), { sx: 0, sy: 0, sw: 1000, sh: 3000, width: 667, height: 2000 });
  assert.deepEqual(targetBox(800, 600), { sx: 0, sy: 0, sw: 800, sh: 600, width: 800, height: 600 });
});

test('targetBox recorta al centro y da el tamaño exacto pedido', () => {
  assert.deepEqual(targetBox(2400, 1600, { crop: [1200, 630] }), { sx: 0, sy: 170, sw: 2400, sh: 1260, width: 1200, height: 630 });
  assert.deepEqual(targetBox(1000, 1000, { crop: [1200, 630] }), { sx: 0, sy: 238, sw: 1000, sh: 525, width: 1200, height: 630 });
  assert.deepEqual(targetBox(3000, 1000, { crop: [1200, 630] }), { sx: 548, sy: 0, sw: 1905, sh: 1000, width: 1200, height: 630 });
});

test('uploadPathFor da la misma ruta que pondrá el servidor', async () => {
  const bytes = new TextEncoder().encode('RIFF0000WEBPdatos de prueba');
  assert.equal(await uploadPathFor(bytes, 'image/webp'), uploadPath(bytes, 'webp'));
  assert.equal(await uploadPathFor(bytes, 'image/jpeg'), uploadPath(bytes, 'jpeg'));
  assert.equal(await uploadPathFor(bytes, 'image/png'), uploadPath(bytes, 'png'));
});
```

Las cuentas del tercer recorte: `scale = max(1200/3000, 630/1000) = 0.63`, `sw = round(1200/0.63) = 1905`, `sh = round(630/0.63) = 1000` y `sx = round((3000 - 1905)/2) = 548`.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/admin/images.test.js`
Expected: FAIL: no existe `admin/src/lib/images.js`.

- [ ] **Step 3: Create `admin/src/lib/images.js`**

```js
/*
  Imágenes elegidas en el panel. El navegador las reduce a un lado máximo de
  2000 px, o las recorta al tamaño exacto que pide el campo (como la imagen al
  compartir), y las convierte a WebP con calidad 0,82. Si el navegador no sabe
  generar WebP, usa JPEG. El nombre es el mismo que pondrá el servidor:
  /uploads/<primeros 32 hex del sha256>.<ext>.
*/
export const MAX_SIDE = 2000;
export const QUALITY = 0.82;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const EXTENSIONS = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };

export class ImageError extends Error {}

/** Parte de la imagen original que se usa (sx, sy, sw, sh) y tamaño final (width, height). */
export function targetBox(width, height, { maxSide = MAX_SIDE, crop = null } = {}) {
  if (crop) {
    const [targetWidth, targetHeight] = crop;
    const scale = Math.max(targetWidth / width, targetHeight / height);
    const sw = Math.round(targetWidth / scale);
    const sh = Math.round(targetHeight / scale);
    return { sx: Math.round((width - sw) / 2), sy: Math.round((height - sh) / 2), sw, sh, width: targetWidth, height: targetHeight };
  }
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { sx: 0, sy: 0, sw: width, sh: height, width: Math.round(width * scale), height: Math.round(height * scale) };
}

export async function uploadPathFor(bytes, type) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const hex = [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `/uploads/${hex.slice(0, 32)}.${EXTENSIONS[type]}`;
}

function encode(canvas, type, quality) {
  if (canvas.convertToBlob) return canvas.convertToBlob({ type, quality });
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Convierte el archivo que eligió la persona. Solo funciona en el navegador. */
export async function processImage(file, { crop = null } = {}) {
  if (!ACCEPTED_TYPES.includes(file.type)) throw new ImageError('Elige una foto en formato JPG, PNG o WebP.');
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageError('No se pudo leer la imagen. Prueba con otro archivo.');
  }
  const box = targetBox(bitmap.width, bitmap.height, { crop });
  const canvas = typeof OffscreenCanvas === 'function'
    ? new OffscreenCanvas(box.width, box.height)
    : Object.assign(document.createElement('canvas'), { width: box.width, height: box.height });
  canvas.getContext('2d').drawImage(bitmap, box.sx, box.sy, box.sw, box.sh, 0, 0, box.width, box.height);
  bitmap.close();
  let blob = await encode(canvas, 'image/webp', QUALITY);
  if (!blob || blob.type !== 'image/webp') blob = await encode(canvas, 'image/jpeg', QUALITY);
  if (!blob) throw new ImageError('No se pudo convertir la imagen. Prueba con otro archivo.');
  if (blob.size > MAX_UPLOAD_BYTES) throw new ImageError('La imagen pesa más de 2 MB incluso reducida. Prueba con otra foto.');
  const path = await uploadPathFor(await blob.arrayBuffer(), blob.type);
  return { blob, path, width: box.width, height: box.height };
}
```

- [ ] **Step 4: Create `admin/src/lib/image-store.js`**

Node no tiene IndexedDB. Este módulo se prueba de punta a punta en la Task 10, cuando una imagen elegida sigue ahí después de recargar.

```js
/*
  Imágenes pendientes de publicar, guardadas en IndexedDB por su ruta
  (/uploads/<hash>.webp). Sobreviven a cerrar la pestaña, igual que el
  borrador. Se borran cuando ya están publicadas o cuando se descarta.
*/
const DB_NAME = 'aquaswim-panel';
const STORE = 'imagenes';

const settle = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export function createImageStore(indexedDB = globalThis.indexedDB) {
  let database;
  const open = () => {
    database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return database;
  };
  const run = async (mode, work) => settle(work((await open()).transaction(STORE, mode).objectStore(STORE)));

  const keys = () => run('readonly', (store) => store.getAllKeys());
  const remove = (path) => run('readwrite', (store) => store.delete(path));

  return {
    put: (path, blob) => run('readwrite', (store) => store.put(blob, path)),
    get: (path) => run('readonly', (store) => store.get(path)),
    keys,
    delete: remove,
    async prune(keep) {
      for (const path of await keys()) {
        if (!keep.has(path)) await remove(path);
      }
    }
  };
}
```

- [ ] **Step 5: Create `tests/fakes/image-store.js`**

```js
/* Almacén de imágenes pendientes en memoria, con la interfaz de admin/src/lib/image-store.js. */
export function createMemoryImageStore(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    map,
    put: async (path, blob) => { map.set(path, blob); },
    get: async (path) => map.get(path),
    keys: async () => [...map.keys()],
    delete: async (path) => { map.delete(path); },
    prune: async (keep) => {
      for (const path of [...map.keys()]) if (!keep.has(path)) map.delete(path);
    }
  };
}
```

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS, todas.

- [ ] **Step 7: Commit**

```bash
git add admin/src/lib/images.js admin/src/lib/image-store.js tests/fakes/image-store.js tests/admin/images.test.js
git commit -m "Reduce, recorta y guarda en el navegador las imágenes elegidas en el panel"
```

---

### Task 7: Lógica de publicación

**Files:**
- Create: `admin/src/lib/publisher.js`
- Test: `tests/admin/publisher.test.js`

**Interfaces:**
- Consumes:
  - `collectImages(content)` de `src/content/schema.js`;
  - el cliente de la Task 5 (solo `uploadImage`, `publish` y `deployStatus`), más `ApiError`, `GENERIC_ERROR` y `OFFLINE_ERROR` en las pruebas;
  - el almacén de imágenes de la Task 6.
- Produces:
  - `POLL_INTERVAL_MS` (5000), `POLL_TIMEOUT_MS` (300000) y `PUBLISH_FAILED`;
  - `imagePaths(content) → Set<string>`;
  - `uploadPendingImages({ api, imageStore, content }) → Promise<{ path, sha }[]>`;
  - `publishDraft({ api, imageStore, content, baseCommit, onStep }) → Promise<respuesta de /api/publish>`, que llama a `onStep` con `'uploading'` y luego `'publishing'`;
  - `waitForDeploy({ api, commit, onState, interval, timeout, sleep, now }) → Promise<'ready' | 'failed' | 'timeout'>`;
  - `describePublishError(error) → { kind: 'conflict' } | { kind: 'invalid', errors, message } | { kind: 'message', message }`.

- [ ] **Step 1: Write the failing tests**

Crea `tests/admin/publisher.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  imagePaths, uploadPendingImages, publishDraft, waitForDeploy, describePublishError,
  PUBLISH_FAILED, POLL_INTERVAL_MS, POLL_TIMEOUT_MS
} from '../../admin/src/lib/publisher.js';
import { ApiError, GENERIC_ERROR, OFFLINE_ERROR } from '../../admin/src/lib/api.js';
import { createMemoryImageStore } from '../fakes/image-store.js';
import { loadSite, section } from '../helpers.js';

const upload = (digit) => `/uploads/${digit.repeat(32)}.webp`;
const SHA = 'a'.repeat(40);

test('los tiempos de espera son los de la especificación', () => {
  assert.equal(POLL_INTERVAL_MS, 5000);
  assert.equal(POLL_TIMEOUT_MS, 300000);
});

test('imagePaths lista cada imagen del contenido una vez', () => {
  const content = loadSite();
  const programs = section(content, 'programs');
  programs.items[0].image = upload('1');
  programs.items[1].image = upload('1');
  const paths = imagePaths(content);
  assert.ok(paths.has(upload('1')));
  assert.ok(paths.has(section(content, 'hero').image));
});

test('sube solo las imágenes pendientes que el borrador usa, una vez cada una', async () => {
  const content = loadSite();
  const programs = section(content, 'programs');
  programs.items[0].image = upload('1');
  programs.items[1].image = upload('1');
  const used = new Blob(['a'], { type: 'image/webp' });
  const unused = new Blob(['b'], { type: 'image/webp' });
  const imageStore = createMemoryImageStore({ [upload('1')]: used, [upload('2')]: unused });
  const sent = [];
  const api = { uploadImage: async (blob) => { sent.push(blob); return { path: upload('1'), sha: SHA }; } };
  assert.deepEqual(await uploadPendingImages({ api, imageStore, content }), [{ path: upload('1'), sha: SHA }]);
  assert.deepEqual(sent, [used]);
});

test('si el servidor nombra distinto una imagen, la publicación se detiene', async () => {
  const content = loadSite();
  section(content, 'hero').image = upload('1');
  const imageStore = createMemoryImageStore({ [upload('1')]: new Blob(['a'], { type: 'image/webp' }) });
  const api = { uploadImage: async () => ({ path: upload('9'), sha: SHA }) };
  await assert.rejects(uploadPendingImages({ api, imageStore, content }), /llegó al servidor como/);
});

test('publishDraft avisa cada paso y manda el contenido, la versión de partida y las imágenes', async () => {
  const content = loadSite();
  const steps = [];
  let body;
  const api = {
    uploadImage: async () => assert.fail('no hay imágenes pendientes'),
    publish: async (request) => { body = request; return { status: 'published', commit: SHA, summary: ['Portada'] }; }
  };
  const result = await publishDraft({ api, imageStore: createMemoryImageStore(), content, baseCommit: 'b'.repeat(40), onStep: (step) => steps.push(step) });
  assert.deepEqual(steps, ['uploading', 'publishing']);
  assert.deepEqual(body, { content, baseCommit: 'b'.repeat(40), images: [] });
  assert.deepEqual(result, { status: 'published', commit: SHA, summary: ['Portada'] });
});

test('waitForDeploy consulta cada 5 s hasta que queda publicado e informa cada estado', async () => {
  const states = ['waiting', 'building', 'ready'];
  const seen = [];
  const sleeps = [];
  const api = { deployStatus: async (commit) => { assert.equal(commit, SHA); return { state: states.shift() }; } };
  const result = await waitForDeploy({ api, commit: SHA, onState: (state) => seen.push(state), sleep: async (ms) => { sleeps.push(ms); } });
  assert.equal(result, 'ready');
  assert.deepEqual(seen, ['waiting', 'building', 'ready']);
  assert.deepEqual(sleeps, [5000, 5000, 5000]);
});

test('waitForDeploy termina cuando el despliegue falla', async () => {
  const api = { deployStatus: async () => ({ state: 'failed' }) };
  assert.equal(await waitForDeploy({ api, commit: SHA, sleep: async () => {} }), 'failed');
});

test('waitForDeploy se rinde a los 5 minutos', async () => {
  let time = 0;
  const api = { deployStatus: async () => ({ state: 'building' }) };
  const result = await waitForDeploy({ api, commit: SHA, sleep: async (ms) => { time += ms; }, now: () => time });
  assert.equal(result, 'timeout');
  assert.equal(time, 300000);
});

test('waitForDeploy sigue esperando si una consulta falla, salvo que la sesión haya vencido', async () => {
  const answers = [new ApiError(503, 'x', { code: 'unavailable' }), { state: 'ready' }];
  const api = { deployStatus: async () => { const answer = answers.shift(); if (answer instanceof Error) throw answer; return answer; } };
  assert.equal(await waitForDeploy({ api, commit: SHA, sleep: async () => {} }), 'ready');
  const expired = new ApiError(401, 'x', { code: 'unauthenticated' });
  await assert.rejects(waitForDeploy({ api: { deployStatus: async () => { throw expired; } }, commit: SHA, sleep: async () => {} }), expired);
});

test('describePublishError dice qué mostrar ante cada error', () => {
  assert.deepEqual(describePublishError(new ApiError(409, 'x', { code: 'conflict' })), { kind: 'conflict' });
  const errors = [{ path: 'sections.0.eyebrow', message: 'Este campo es obligatorio.' }];
  assert.deepEqual(describePublishError(new ApiError(422, 'El contenido tiene errores.', { errors })), { kind: 'invalid', errors, message: 'El contenido tiene errores.' });
  assert.deepEqual(describePublishError(new ApiError(413, 'La imagen pesa más de 2 MB.')), { kind: 'message', message: 'La imagen pesa más de 2 MB.' });
  assert.deepEqual(describePublishError(new ApiError(0, OFFLINE_ERROR, { code: 'offline' })), { kind: 'message', message: OFFLINE_ERROR });
  assert.deepEqual(describePublishError(new ApiError(503, 'No se pudo completar.', { code: 'unavailable' })), { kind: 'message', message: PUBLISH_FAILED });
  assert.deepEqual(describePublishError(new ApiError(504, GENERIC_ERROR, { code: 'notJson' })), { kind: 'message', message: PUBLISH_FAILED });
  assert.deepEqual(describePublishError(new Error('raro')), { kind: 'message', message: PUBLISH_FAILED });
  assert.equal(PUBLISH_FAILED, 'No se pudo publicar, inténtalo en unos minutos.');
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/admin/publisher.test.js`
Expected: FAIL: no existe `admin/src/lib/publisher.js`.

- [ ] **Step 3: Create `admin/src/lib/publisher.js`**

```js
/*
  Publicación desde el panel:
    1. sube cada imagen pendiente que usa el borrador, una petición por
       imagen, por el límite de 4,5 MB del cuerpo en Vercel;
    2. envía el contenido con la versión de partida y las imágenes;
    3. consulta el estado del despliegue cada 5 s, durante 5 minutos como máximo.
  describePublishError traduce un error a lo que el panel debe mostrar.
*/
import { collectImages } from '../../../src/content/schema.js';

export const POLL_INTERVAL_MS = 5000;
export const POLL_TIMEOUT_MS = 5 * 60 * 1000;
export const PUBLISH_FAILED = 'No se pudo publicar, inténtalo en unos minutos.';

/** Rutas de imagen que usa el contenido, sin repetir. */
export const imagePaths = (content) => new Set(collectImages(content).map(({ value }) => value));

export async function uploadPendingImages({ api, imageStore, content }) {
  const pending = new Set(await imageStore.keys());
  const uploaded = [];
  for (const path of imagePaths(content)) {
    if (!pending.has(path)) continue;
    const result = await api.uploadImage(await imageStore.get(path));
    if (result.path !== path) throw new Error(`La imagen ${path} llegó al servidor como ${result.path}.`);
    uploaded.push({ path: result.path, sha: result.sha });
  }
  return uploaded;
}

export async function publishDraft({ api, imageStore, content, baseCommit, onStep = () => {} }) {
  onStep('uploading');
  const images = await uploadPendingImages({ api, imageStore, content });
  onStep('publishing');
  return api.publish({ content, baseCommit, images });
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Espera el despliegue: 'ready', 'failed' o 'timeout'. Un fallo pasajero no corta la espera. */
export async function waitForDeploy({
  api, commit, onState = () => {}, interval = POLL_INTERVAL_MS, timeout = POLL_TIMEOUT_MS, sleep = wait, now = Date.now
}) {
  const deadline = now() + timeout;
  while (now() < deadline) {
    await sleep(interval);
    let state;
    try {
      ({ state } = await api.deployStatus(commit));
    } catch (error) {
      if (error?.status === 401) throw error;
      continue;
    }
    onState(state);
    if (state === 'ready' || state === 'failed') return state;
  }
  return 'timeout';
}

/** Qué mostrar ante un error al publicar. */
export function describePublishError(error) {
  if (error?.code === 'conflict') return { kind: 'conflict' };
  if (error?.status === 422 && error.errors?.length) return { kind: 'invalid', errors: error.errors, message: error.message };
  const status = error?.status;
  if (status === 0 || (status >= 400 && status < 500 && error.code !== 'notJson')) {
    return { kind: 'message', message: error.message };
  }
  return { kind: 'message', message: PUBLISH_FAILED };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS, todas.

- [ ] **Step 5: Commit**

```bash
git add admin/src/lib/publisher.js tests/admin/publisher.test.js
git commit -m "Agrega la lógica de publicación del panel: imágenes, envío y espera del despliegue"
```

---

### Task 8: Página de vista previa

`admin/preview.html` dibuja el borrador con el render del sitio. Recibe el contenido por `postMessage`, solo del mismo origen. Si el borrador tiene errores, conserva el último dibujo bueno. Todo se ve ya revelado y sin `motion.js`. Un clic en una sección le pide al panel que abra su formulario.

**Files:**
- Create: `admin/preview.html`, `admin/src/preview/protocol.js`, `admin/src/preview/prepare.js`, `admin/src/preview/preview.js`, `admin/src/preview/preview.css`
- Modify: `vite-plugin-content.js`, `vite.config.js`, `tests/vite-plugin-content.test.js`, `tests/build.test.js`
- Test: `tests/admin/prepare.test.js`

**Interfaces:**
- Consumes:
  - `renderPage(content)` de `src/render/index.js`;
  - `validateContent` y `collectImages` de `src/content/schema.js`;
  - `setIn` y `parsePath` de la Task 4.
- Produces:
  - `protocol.js`: `MESSAGE = { render: 'aq:render', focus: 'aq:focus', ready: 'aq:ready', rendered: 'aq:rendered', invalid: 'aq:invalid', pick: 'aq:pick' }` y `fromSameOrigin(event, origin)`.
  - `prepare.js`: `withImageUrls(content, urls)` y `visibleSectionIndexes(content)`.
  - La página de vista previa:
    - acepta `{ type: 'aq:render', content, images }` y `{ type: 'aq:focus', index }`;
    - envía al panel `aq:ready`, `aq:rendered`, `aq:invalid` y `{ type: 'aq:pick', target }`, donde `target` es `{ kind: 'section', index }` o `{ kind: 'settings', key: 'header' | 'footer' }`;
    - cada bloque de `<main>` lleva `data-section-index` con su índice en `content.sections`.
  - `vite-plugin-content.js` exporta `SPRITE_MARK`, `extractSprite(html)` e `injectSprite(html, sprite)`, y llena `<!--content:sprite-->` en `/admin/preview.html`.

- [ ] **Step 1: Write the failing tests**

Crea `tests/admin/prepare.test.js`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withImageUrls, visibleSectionIndexes } from '../../admin/src/preview/prepare.js';
import { MESSAGE, fromSameOrigin } from '../../admin/src/preview/protocol.js';
import { loadSite, section, sectionIndex } from '../helpers.js';

const pending = `/uploads/${'a'.repeat(32)}.webp`;

test('withImageUrls cambia solo las imágenes pendientes y no toca el original', () => {
  const content = loadSite();
  section(content, 'hero').image = pending;
  section(content, 'programs').items[1].image = pending;
  const result = withImageUrls(content, { [pending]: 'blob:http://localhost/123' });
  assert.equal(section(result, 'hero').image, 'blob:http://localhost/123');
  assert.equal(section(result, 'programs').items[1].image, 'blob:http://localhost/123');
  assert.equal(section(result, 'programs').items[0].image, section(content, 'programs').items[0].image);
  assert.equal(section(content, 'hero').image, pending);
  assert.equal(result.sections[sectionIndex(content, 'team')], content.sections[sectionIndex(content, 'team')]);
});

test('withImageUrls sin imágenes pendientes devuelve el mismo contenido', () => {
  const content = loadSite();
  assert.equal(withImageUrls(content, {}), content);
});

test('visibleSectionIndexes da el índice de cada sección visible, en orden', () => {
  const content = loadSite();
  section(content, 'programs').visible = false;
  const indexes = visibleSectionIndexes(content);
  assert.equal(indexes.length, content.sections.length - 1);
  assert.ok(!indexes.includes(sectionIndex(content, 'programs')));
  assert.deepEqual(indexes, [...indexes].sort((a, b) => a - b));
});

test('los mensajes solo se aceptan del mismo origen y con el prefijo aq:', () => {
  const origin = 'http://localhost:5173';
  assert.equal(MESSAGE.render, 'aq:render');
  assert.equal(fromSameOrigin({ origin, data: { type: MESSAGE.pick } }, origin), true);
  assert.equal(fromSameOrigin({ origin: 'https://otro.sitio', data: { type: MESSAGE.pick } }, origin), false);
  assert.equal(fromSameOrigin({ origin, data: { type: 'otro' } }, origin), false);
  assert.equal(fromSameOrigin({ origin, data: null }, origin), false);
});
```

En `tests/vite-plugin-content.test.js`, cambia el import del plugin por:

```js
import contentPlugin, {
  loadContent, injectContent, stampSitemap, extractSprite, injectSprite, HEAD_MARK, BODY_MARK, SPRITE_MARK
} from '../vite-plugin-content.js';
```

y agrega al final:

```js
const readRoot = (file) => readFileSync(join(ROOT, file), 'utf8');

test('extractSprite toma el sprite de íconos de index.html', () => {
  const sprite = extractSprite(readRoot('index.html'));
  assert.ok(sprite.startsWith('<svg class="svg-sprite"'));
  assert.ok(sprite.endsWith('</svg>'));
  assert.ok(sprite.includes('id="icon-whatsapp"'));
  assert.throws(() => extractSprite('<html></html>'), /sprite/);
  assert.throws(() => injectSprite('<html></html>', sprite), /marcador/);
});

test('la vista previa del panel recibe el sprite del sitio', () => {
  const plugin = pluginFor('build');
  const html = plugin.transformIndexHtml.handler(`<body>${SPRITE_MARK}<div id="preview-root"></div></body>`, { path: '/admin/preview.html' });
  assert.ok(html.includes('<svg class="svg-sprite"'));
  assert.ok(!html.includes(SPRITE_MARK));
});

test('la vista previa carga las mismas fuentes que la página pública', () => {
  const fonts = (file) => readRoot(file).match(/https:\/\/fonts\.googleapis\.com\/css2\?[^"]+/)[0];
  assert.equal(fonts('admin/preview.html'), fonts('index.html'));
});
```

En `tests/build.test.js`, dentro de la prueba y antes de la última línea (el `for`), agrega:

```js
  const preview = readFileSync(join(outDir, 'admin/preview.html'), 'utf8');
  assert.ok(preview.includes('<svg class="svg-sprite"'));
  assert.ok(!preview.includes('<!--content:sprite-->'));
  for (const file of scriptsOf(preview)) assert.ok(!siteScripts.has(file), `${file} se carga también en la página pública`);
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `node --test tests/admin/prepare.test.js tests/vite-plugin-content.test.js tests/build.test.js`
Expected: FAIL:
- no existen `prepare.js` ni `protocol.js`;
- el plugin no exporta `extractSprite`;
- no existe `admin/preview.html`.

- [ ] **Step 3: Create `admin/src/preview/protocol.js`**

```js
/*
  Mensajes entre el panel y su vista previa (mismo origen, por postMessage).
    panel → vista previa: render { content, images }, focus { index }
    vista previa → panel: ready, rendered, invalid, pick { target }
  target es { kind: 'section', index } o { kind: 'settings', key }.
*/
export const MESSAGE = {
  render: 'aq:render',
  focus: 'aq:focus',
  ready: 'aq:ready',
  rendered: 'aq:rendered',
  invalid: 'aq:invalid',
  pick: 'aq:pick'
};

export const fromSameOrigin = (event, origin = globalThis.location?.origin) =>
  event.origin === origin && typeof event.data?.type === 'string' && event.data.type.startsWith('aq:');
```

- [ ] **Step 4: Create `admin/src/preview/prepare.js`**

```js
/*
  Preparación del borrador para la vista previa, sin DOM:
    - withImageUrls cambia la ruta de cada imagen pendiente por su blob: URL;
    - visibleSectionIndexes dice qué sección del borrador es cada bloque de
      <main>, para que un clic en la vista previa abra su formulario.
*/
import { collectImages } from '../../../src/content/schema.js';
import { parsePath, setIn } from '../lib/paths.js';

export function withImageUrls(content, urls) {
  let result = content;
  for (const { path, value } of collectImages(content)) {
    if (Object.hasOwn(urls, value)) result = setIn(result, parsePath(path), urls[value]);
  }
  return result;
}

export const visibleSectionIndexes = (content) =>
  content.sections.flatMap((item, index) => (item.visible ? [index] : []));
```

- [ ] **Step 5: Create the preview page**

Crea `admin/preview.html`. El enlace de las fuentes debe ser idéntico al de `index.html`, y una prueba lo vigila:

```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <title>Vista previa</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="/styles.css" />
    <link rel="stylesheet" href="/motion.css" />
    <link rel="stylesheet" href="/admin/src/preview/preview.css" />
  </head>
  <body>
    <!--content:sprite-->
    <div id="preview-root"><p class="preview-waiting">Cargando la vista previa…</p></div>
    <script type="module" src="/admin/src/preview/preview.js"></script>
  </body>
</html>
```

Crea `admin/src/preview/preview.css`:

```css
/* Solo en la vista previa del panel: todo visible y sin animación de entrada,
   y un contorno sobre lo que se puede editar con un clic. */
html { scroll-behavior: auto; }
.reveal, .reveal.is-visible { transition: none !important; }
[data-section-index], .site-header, .site-footer { cursor: pointer; }
[data-section-index]:hover, .site-footer:hover { outline: 2px dashed rgba(69, 222, 216, .7); outline-offset: -2px; }
[data-section-index].preview-selected { outline: 3px solid #45ded8; outline-offset: -3px; }
.floating-whatsapp { pointer-events: none; }
.preview-waiting { margin: 0; padding: 48px; color: #a9c8d5; font: 500 16px/1.5 "DM Sans", sans-serif; }
```

Crea `admin/src/preview/preview.js`:

```js
/*
  Vista previa del panel. Recibe el borrador por postMessage (solo del panel,
  del mismo origen), lo valida y lo dibuja con el mismo render del sitio. Si
  el borrador tiene errores, conserva el último dibujo bueno. No carga
  script.js, motion.js ni los videos de Instagram: todo se muestra ya visible.
  Un clic en una sección le pide al panel que abra su formulario.
*/
import { renderPage } from '../../../src/render/index.js';
import { validateContent } from '../../../src/content/schema.js';
import { MESSAGE, fromSameOrigin } from './protocol.js';
import { withImageUrls, visibleSectionIndexes } from './prepare.js';

const root = document.getElementById('preview-root');
const panel = window.parent;
const post = (message) => panel.postMessage(message, location.origin);
let focused = null;

function highlight(index) {
  root.querySelectorAll('.preview-selected').forEach((element) => element.classList.remove('preview-selected'));
  const block = index === null ? null : root.querySelector(`[data-section-index="${index}"]`);
  block?.classList.add('preview-selected');
  return block;
}

function draw(content, images) {
  let body;
  try {
    if (validateContent(content).errors.length) return post({ type: MESSAGE.invalid });
    ({ body } = renderPage(withImageUrls(content, images)));
  } catch {
    return post({ type: MESSAGE.invalid });
  }
  const scroll = window.scrollY;
  root.innerHTML = body;
  const blocks = root.querySelector('main')?.children ?? [];
  visibleSectionIndexes(content).forEach((index, position) => {
    if (blocks[position]) blocks[position].dataset.sectionIndex = String(index);
  });
  root.querySelectorAll('.reveal').forEach((element) => element.classList.add('is-visible'));
  const year = root.querySelector('#year');
  if (year) year.textContent = String(new Date().getFullYear());
  highlight(focused);
  window.scrollTo(0, scroll);
  return post({ type: MESSAGE.rendered });
}

window.addEventListener('message', (event) => {
  if (event.source !== panel || !fromSameOrigin(event)) return;
  const { type } = event.data;
  if (type === MESSAGE.render) draw(event.data.content, event.data.images ?? {});
  if (type === MESSAGE.focus) {
    focused = event.data.index;
    highlight(focused)?.scrollIntoView({ block: 'start' });
  }
});

// Ningún enlace ni botón navega: un clic elige qué editar.
root.addEventListener('click', (event) => {
  event.preventDefault();
  const block = event.target.closest('[data-section-index]');
  if (block) return post({ type: MESSAGE.pick, target: { kind: 'section', index: Number(block.dataset.sectionIndex) } });
  if (event.target.closest('.site-header')) return post({ type: MESSAGE.pick, target: { kind: 'settings', key: 'header' } });
  if (event.target.closest('.site-footer')) return post({ type: MESSAGE.pick, target: { kind: 'settings', key: 'footer' } });
  return undefined;
});
root.addEventListener('submit', (event) => event.preventDefault());

post({ type: MESSAGE.ready });
```

- [ ] **Step 6: Inject the sprite with the content plugin**

En `vite-plugin-content.js`:

Debajo de `export const BODY_MARK = '<!--content:body-->';`, agrega:

```js
export const SPRITE_MARK = '<!--content:sprite-->';

/** El sprite de íconos vive una sola vez, en index.html; la vista previa del panel lo copia de ahí. */
export function extractSprite(html) {
  const match = /<svg class="svg-sprite"[\s\S]*?<\/svg>/.exec(html);
  if (!match) throw new Error('index.html no tiene el sprite de íconos (<svg class="svg-sprite">).');
  return match[0];
}

export function injectSprite(html, sprite) {
  if (!html.includes(SPRITE_MARK)) throw new Error(`La vista previa no tiene el marcador ${SPRITE_MARK}.`);
  return html.replace(SPRITE_MARK, () => sprite);
}
```

Hay tres cambios más:
- En la función por defecto, reemplaza `  let command;` por `  let command;\n  let indexFile;`.
- En `configResolved`, agrega `      indexFile = resolve(config.root, 'index.html');`.
- Reemplaza el `handler` de `transformIndexHtml` por:

```js
      handler(html, ctx) {
        if (ctx.path === '/index.html') return injectContent(html, loadContent(contentFile));
        if (ctx.path === '/admin/preview.html') return injectSprite(html, extractSprite(readFileSync(indexFile, 'utf8')));
        // El panel (/admin/index.html) no lleva contenido del sitio.
        return html;
      }
```

- [ ] **Step 7: Add the preview entry to Vite**

En `vite.config.js`, dentro de `input`, agrega `preview: page('./admin/preview.html')` después de `admin`.

- [ ] **Step 8: Run the tests and try it**

Run: `npm test`
Expected: PASS, todas.

Run: `npm run dev` y abre `http://localhost:5173/admin/preview.html`.
Expected: dice «Cargando la vista previa…» y la consola no muestra errores. Todavía no tiene panel que le mande contenido; la Task 11 lo conecta. Detén el servidor.

- [ ] **Step 9: Commit**

```bash
git add admin/preview.html admin/src/preview vite-plugin-content.js vite.config.js tests/admin/prepare.test.js tests/vite-plugin-content.test.js tests/build.test.js
git commit -m "Agrega la página de vista previa del panel con el render del sitio"
```

---

### Task 9: Panel: arranque, sesión y barra superior

Primera versión visible del panel. Se puede entrar, cambiar la contraseña obligatoria, ver el estado ("Todo publicado" o "N cambios sin publicar"), descartar, cambiar la contraseña y salir. Si la sesión vence, el panel pide entrar de nuevo sin perder el borrador. El área de trabajo queda vacía hasta la Task 10.

**Files:**
- Create:
  - `admin/src/app.jsx` y `admin/src/styles.css`;
  - en `admin/src/components/`: `Icon.jsx`, `Dialog.jsx`, `ConfirmDialog.jsx`, `LoginForm.jsx`, `PasswordForm.jsx`, `TopBar.jsx` y `Editor.jsx`;
  - `tests/e2e/panel.e2e.js`.
- Modify: `admin/src/main.jsx`, `package.json` (script `test:e2e`)

**Interfaces:**
- Consumes:
  - `createApi`, `ApiError` (Task 5);
  - `createDraftStore` (Task 5);
  - `withSession` (Task 5);
  - `changesLabel` (Task 5);
  - `editorReducer`, `initialState`, `pendingChanges` (Task 4);
  - `validateContent`;
  - `DEV_USERS` y el servidor de desarrollo (Task 3).
- Produces:
  - **Componentes:**
    - `<Dialog title onClose wide>`: un `<dialog>` modal con `aria-label={title}`. Sin `onClose`, Esc no lo cierra.
    - `<ConfirmDialog title message confirmLabel danger onConfirm onCancel>`.
    - `<LoginForm api onLoggedIn initialUsername>`.
    - `<PasswordForm api onDone>`.
    - `<TopBar user changes errors publishing onDiscard onHistory onPublish onShowErrors onChangePassword onUsers onLogout>`. Oculta los botones cuyo manejador no llega.
    - `<Icon name>`, con los nombres `eye`, `eyeOff`, `up`, `down`, `trash`, `plus` y `back`.
    - `<Editor api user onLogout>`.
  - **Clases CSS** que usan las pruebas: `.topbar-status`, `.topbar-errors`, `.menu > button`, `.notice`.
  - **Pruebas de punta a punta:** `tests/e2e/panel.e2e.js`, con `BASE`, `ROOT`, `login(page, user)`, `openPanel({ viewport, user })` y `waitForText(locator, text)`.

- [ ] **Step 1: Write the failing end-to-end test**

Agrega a `package.json`, dentro de `scripts` y después de `"test"`:

```json
    "test:e2e": "node --test tests/e2e/panel.e2e.js",
```

Crea `tests/e2e/panel.e2e.js`:

```js
/*
  Pruebas de punta a punta del panel: Vite en modo desarrollo con la API
  simulada (vite-plugin-panel-dev.js) y Chrome con playwright-core.
  Ejecutar con `npm run test:e2e`. El estado de la API simulada se comparte
  entre pruebas del archivo, así que las que publican van al final.
*/
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { DEV_USERS } from '../fakes/backend.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CHROME = process.env.CHROME_PATH ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 5199;
const BASE = `http://localhost:${PORT}`;

let server;
let browser;

before(async () => {
  server = await createServer({ root: ROOT, logLevel: 'error', server: { host: 'localhost', port: PORT, strictPort: true } });
  await server.listen();
  browser = await chromium.launch({ headless: true, executablePath: CHROME });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function login(page, { username, password }) {
  await page.getByLabel('Usuario').fill(username);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

async function openPanel({ viewport = { width: 1440, height: 900 }, user = DEV_USERS.admin } = {}) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  await page.goto(`${BASE}/admin/`);
  await login(page, user);
  await page.locator('.topbar-status').waitFor();
  return { context, page };
}

const waitForText = (locator, text) => locator.filter({ hasText: text }).first().waitFor({ timeout: 15000 });

test('rechaza una contraseña incorrecta sin decir si el usuario existe', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${BASE}/admin/`);
  await login(page, { username: 'admin', password: 'no-es-la-clave' });
  await waitForText(page.getByRole('alert'), 'Usuario o contraseña incorrectos.');
  await context.close();
});

test('entra al editor, que muestra que todo está publicado, y cierra sesión', async () => {
  const { context, page } = await openPanel();
  await waitForText(page.locator('.topbar-status'), 'Todo publicado');
  await page.locator('.menu > button').click();
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).click();
  await page.getByRole('button', { name: 'Entrar' }).waitFor();
  await page.reload();
  await page.getByRole('button', { name: 'Entrar' }).waitFor();
  await context.close();
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npm run test:e2e`
Expected: FAIL. El panel solo muestra «Cargando el panel…», así que no aparece el campo «Usuario».

- [ ] **Step 3: Create `admin/src/styles.css`**

Este archivo trae desde ya los estilos de todo el panel, incluidos los componentes de las Tasks 10 a 12:

```css
/* Panel de Aquaswim: interfaz clara para editar. La vista previa usa los estilos del sitio. */
:root {
  --ink: #0d2233;
  --ink-soft: #4d6677;
  --line: #d5e2e9;
  --bg: #eef4f7;
  --card: #ffffff;
  --navy: #011321;
  --aqua: #17a9a4;
  --aqua-dark: #0f7f7b;
  --aqua-soft: #e3f7f6;
  --danger: #b42318;
  --danger-soft: #fdecea;
  --warn: #8a5a00;
  --ok: #1e6b43;
  --ok-soft: #e6f6ec;
  color: var(--ink);
  background: var(--bg);
  font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}
* { box-sizing: border-box; }
body { margin: 0; }
button, input, select, textarea { font: inherit; color: inherit; }
h1, h2, h3 { margin: 0; line-height: 1.25; }
:focus-visible { outline: 3px solid var(--aqua); outline-offset: 2px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

/* Botones */
.button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 38px; padding: 0 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); color: var(--ink); font-weight: 600; text-decoration: none; cursor: pointer; }
.button:hover:not(:disabled) { border-color: var(--aqua); }
.button:disabled { opacity: .5; cursor: not-allowed; }
.button-primary { background: var(--aqua-dark); border-color: var(--aqua-dark); color: #fff; }
.button-primary:hover:not(:disabled) { background: var(--aqua); }
.button-danger { background: var(--danger); border-color: var(--danger); color: #fff; }
.button-ghost { background: transparent; border-color: transparent; }
.button-link { padding: 0; border: 0; background: none; color: var(--aqua-dark); text-decoration: underline; cursor: pointer; justify-self: start; }
.button svg, .icon-button svg { width: 18px; height: 18px; }
.icon-button { display: inline-grid; place-items: center; width: 30px; height: 30px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--ink-soft); cursor: pointer; }
.icon-button:hover:not(:disabled) { background: var(--aqua-soft); color: var(--ink); }
.icon-button:disabled { opacity: .3; cursor: default; }

/* Mensajes */
.boot, .screen-message { display: grid; place-content: center; justify-items: center; gap: 12px; min-height: 100vh; margin: 0; color: var(--ink-soft); text-align: center; }
.alert { margin: 0; padding: 10px 12px; border-radius: 8px; }
.alert p { margin: 0 0 6px; }
.alert-error { background: var(--danger-soft); color: var(--danger); }
.alert-info { background: var(--aqua-soft); color: var(--aqua-dark); }
.alert-success { background: var(--ok-soft); color: var(--ok); }
.notice { display: flex; align-items: center; gap: 12px; margin: 0; padding: 8px 16px; background: var(--aqua-soft); color: var(--aqua-dark); }

/* Inicio de sesión */
.auth { display: grid; place-items: center; min-height: 100vh; padding: 24px; background: var(--navy); }
.auth-card { display: grid; gap: 16px; width: min(400px, 100%); padding: 32px; border-radius: 16px; background: var(--card); box-shadow: 0 24px 60px rgba(0, 0, 0, .35); }
.auth-card h1 { font-size: 24px; }
.auth-card p { margin: 0; color: var(--ink-soft); }
.stack { display: grid; gap: 14px; }

/* Campos */
.field { display: grid; gap: 4px; margin-bottom: 14px; }
.stack .field { margin-bottom: 0; }
.field-label { font-size: 14px; font-weight: 600; }
.optional { font-weight: 400; color: var(--ink-soft); }
.field input:not([type="checkbox"]):not([type="file"]), .field textarea, .field select { width: 100%; padding: 9px 11px; border: 1px solid var(--line); border-radius: 8px; background: #fff; }
.field textarea { min-height: 80px; resize: vertical; }
.field [aria-invalid="true"] { border-color: var(--danger); background: #fffafa; }
.field-hint, .field-count { font-size: 12px; color: var(--ink-soft); }
.field-count { justify-self: end; }
.field-error { margin: 0; font-size: 13px; color: var(--danger); }
.field-warning { margin: 0; font-size: 13px; color: var(--warn); }
.field-check label { display: flex; align-items: center; gap: 8px; font-weight: 500; }
.group, .list { margin: 0 0 16px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 10px; background: #fafcfd; }
.group legend, .list legend { padding: 0 6px; font-weight: 700; }
.list-count { font-size: 13px; font-weight: 400; color: var(--ink-soft); }
.list-item { margin-bottom: 8px; border: 1px solid var(--line); border-radius: 8px; background: #fff; }
.list-item-header { display: flex; align-items: center; gap: 2px; padding: 4px 6px 4px 4px; }
.list-item-title { display: flex; flex: 1; align-items: center; gap: 8px; padding: 6px 8px; border: 0; background: none; font-weight: 600; text-align: left; cursor: pointer; }
.list-item-body { padding: 10px 12px 0; border-top: 1px solid var(--line); }
.image-picker { display: flex; align-items: center; gap: 12px; }
.image-picker .visually-hidden:focus-visible + .button { outline: 3px solid var(--aqua); outline-offset: 2px; }
.image-thumb { width: 96px; height: 64px; border: 1px solid var(--line); border-radius: 6px; background: #f0f4f6; object-fit: cover; }
.image-empty { display: grid; place-items: center; font-size: 12px; color: var(--ink-soft); }
.badge { display: inline-block; min-width: 20px; padding: 0 6px; border-radius: 999px; background: #e7eef2; color: var(--ink-soft); font-size: 12px; font-weight: 600; text-align: center; }
.badge-error { background: var(--danger); color: #fff; }

/* Editor y barra superior */
.editor { display: flex; flex-direction: column; height: 100vh; }
.topbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 10px 16px; background: var(--navy); color: #f7fbff; }
.topbar .button-ghost { color: #f7fbff; }
.topbar .button-ghost:hover:not(:disabled) { background: rgba(255, 255, 255, .1); }
.topbar-brand { font-size: 17px; letter-spacing: .02em; }
.topbar-status { margin: 0; padding: 4px 10px; border-radius: 999px; background: rgba(255, 255, 255, .1); font-size: 13px; }
.topbar-status.has-changes { background: #ffd166; color: #3d2c00; }
.topbar-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-left: auto; }
.topbar-errors { flex-basis: 100%; margin: 0; font-size: 13px; color: #ffb4ab; }
.topbar-errors .button-link { color: #ffd9d4; }
.menu { position: relative; }
.menu-list { position: absolute; top: calc(100% + 6px); right: 0; z-index: 20; display: grid; min-width: 200px; padding: 6px; border-radius: 10px; background: #fff; color: var(--ink); box-shadow: 0 12px 32px rgba(0, 0, 0, .2); }
.menu-list button { padding: 8px 10px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
.menu-list button:hover { background: var(--aqua-soft); }

/* Área de trabajo: secciones, formulario y vista previa */
.mobile-tabs, .back-to-list { display: none; }
.workspace { display: grid; flex: 1; grid-template-columns: 250px minmax(340px, 460px) 1fr; min-height: 0; }
.pane { min-height: 0; overflow: auto; }
.pane-sections { padding: 16px 10px; border-right: 1px solid var(--line); background: #fff; }
.pane-form { padding: 20px 22px 60px; }
.pane-preview { display: flex; flex-direction: column; overflow: hidden; border-left: 1px solid var(--line); background: #dfe8ed; }
.pane-title { margin: 4px 8px 8px; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: var(--ink-soft); }
.pane-empty { padding: 24px; color: var(--ink-soft); }
.sections { display: grid; gap: 2px; margin: 0 0 20px; padding: 0; list-style: none; }
.section-row { display: flex; align-items: center; border-radius: 8px; }
.section-row.is-selected { background: var(--aqua-soft); }
.section-row.is-hidden .section-name { color: var(--ink-soft); }
.section-row.is-dragging { opacity: .4; }
.section-row[draggable="true"] { cursor: grab; }
.section-state { margin-right: 4px; font-size: 12px; color: var(--ink-soft); }
.section-name { display: flex; flex: 1; align-items: center; gap: 6px; padding: 8px; border: 0; background: none; font-weight: 600; text-align: left; cursor: pointer; }
.section-tools { display: flex; }
.form-title { margin-bottom: 14px; font-size: 22px; }

/* Vista previa */
.preview { display: flex; flex-direction: column; height: 100%; }
.preview-toolbar { display: flex; align-items: center; gap: 6px; padding: 8px 12px; border-bottom: 1px solid var(--line); background: #fff; }
.preview-toolbar .is-active { background: var(--aqua-soft); }
.preview-note { margin-left: auto; font-size: 13px; color: var(--warn); }
.preview-box { position: relative; flex: 1; overflow: hidden; }
.preview-frame { display: block; margin: 0 auto; border: 0; background: var(--navy); transform-origin: top left; }

/* Ventanas */
.dialog { width: min(520px, calc(100% - 32px)); padding: 0; border: 0; border-radius: 14px; color: var(--ink); box-shadow: 0 24px 64px rgba(0, 0, 0, .3); }
.dialog-wide { width: min(760px, calc(100% - 32px)); }
.dialog::backdrop { background: rgba(1, 19, 33, .55); }
.dialog-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 20px; border-bottom: 1px solid var(--line); }
.dialog-header h2 { font-size: 18px; }
.dialog-body { display: grid; gap: 14px; padding: 18px 20px 20px; }
.dialog-body > p { margin: 0; }
.dialog-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.dialog-actions-column { flex-direction: column; align-items: stretch; }
.publish-progress { display: flex; align-items: center; gap: 10px; margin: 0; }
.spinner { width: 18px; height: 18px; border: 3px solid var(--aqua-soft); border-top-color: var(--aqua-dark); border-radius: 50%; animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.history, .users { display: grid; gap: 8px; max-height: 50vh; margin: 0; padding: 0; overflow: auto; list-style: none; }
.history-item, .user-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; }
.history-summary, .user-meta { margin: 2px 0 0; font-size: 13px; color: var(--ink-soft); }
.temp-password { padding: 8px 12px; border-radius: 8px; background: #fff; font: 600 18px/1.4 ui-monospace, Consolas, monospace; letter-spacing: .05em; user-select: all; }
.user-form { padding-top: 12px; border-top: 1px solid var(--line); }

@media (prefers-reduced-motion: reduce) {
  .spinner { animation: none; }
}

/* Celular: el formulario y la vista previa van en pestañas */
@media (max-width: 960px) {
  .editor { height: auto; min-height: 100vh; }
  .workspace { grid-template-columns: 1fr; }
  .mobile-tabs { position: sticky; top: 0; z-index: 10; display: flex; gap: 6px; padding: 8px 12px; border-bottom: 1px solid var(--line); background: #fff; }
  .mobile-tabs .is-active { background: var(--aqua-soft); }
  .pane { overflow: visible; }
  .pane-sections { border-right: 0; }
  .pane-preview { height: calc(100vh - 120px); border-left: 0; }
  .back-to-list { display: inline-flex; margin-bottom: 12px; }
  .workspace[data-tab="preview"] .pane-sections,
  .workspace[data-tab="preview"] .pane-form,
  .workspace[data-tab="edit"] .pane-preview,
  .workspace[data-tab="edit"][data-mobile-pane="list"] .pane-form,
  .workspace[data-tab="edit"][data-mobile-pane="form"] .pane-sections { display: none; }
}
```

- [ ] **Step 4: Create the small components**

`admin/src/components/Icon.jsx`:

```jsx
const PATHS = {
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  eyeOff: 'M3 3l18 18 M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1 M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.5 4.5-1.2',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  trash: 'M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3',
  plus: 'M12 5v14 M5 12h14',
  back: 'M15 18l-6-6 6-6'
};

/** Ícono de línea; el texto accesible lo da el botón que lo contiene. */
export function Icon({ name }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
```

`admin/src/components/Dialog.jsx`:

```jsx
import { useEffect, useRef } from 'preact/hooks';

/** Ventana modal con <dialog>. Esc o el botón Cerrar llaman a onClose; sin onClose no se puede cerrar. */
export function Dialog({ title, onClose, wide = false, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      class={`dialog${wide ? ' dialog-wide' : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
    >
      <header class="dialog-header">
        <h2>{title}</h2>
        {onClose && <button class="button button-ghost" type="button" aria-label="Cerrar" onClick={onClose}>✕</button>}
      </header>
      <div class="dialog-body">{children}</div>
    </dialog>
  );
}
```

`admin/src/components/ConfirmDialog.jsx`:

```jsx
import { Dialog } from './Dialog.jsx';

export function ConfirmDialog({ title, message, confirmLabel, danger = false, onConfirm, onCancel }) {
  return (
    <Dialog title={title} onClose={onCancel}>
      <p>{message}</p>
      <div class="dialog-actions">
        <button class="button" type="button" onClick={onCancel}>Cancelar</button>
        <button class={`button ${danger ? 'button-danger' : 'button-primary'}`} type="button" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Dialog>
  );
}
```

`admin/src/components/LoginForm.jsx`:

```jsx
import { useState } from 'preact/hooks';

export function LoginForm({ api, onLoggedIn, initialUsername = '' }) {
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { user } = await api.login(username, password);
      onLoggedIn(user);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <form class="stack" onSubmit={submit}>
      <label class="field">
        <span class="field-label">Usuario</span>
        <input name="username" autocomplete="username" value={username} required onInput={(event) => setUsername(event.currentTarget.value)} />
      </label>
      <label class="field">
        <span class="field-label">Contraseña</span>
        <input name="password" type="password" autocomplete="current-password" value={password} required onInput={(event) => setPassword(event.currentTarget.value)} />
      </label>
      {error && <p class="alert alert-error" role="alert">{error}</p>}
      <button class="button button-primary" type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}
```

`admin/src/components/PasswordForm.jsx`:

```jsx
import { useState } from 'preact/hooks';

const PASSWORD_MIN = 10;

export function PasswordForm({ api, onDone }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (next !== repeat) {
      setError('Las dos contraseñas nuevas no coinciden.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { user } = await api.changePassword(current, next);
      onDone(user);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <form class="stack" onSubmit={submit}>
      <div class="field">
        <label class="field-label" for="clave-actual">Contraseña actual</label>
        <input id="clave-actual" name="current-password" type="password" autocomplete="current-password" value={current} required onInput={(event) => setCurrent(event.currentTarget.value)} />
      </div>
      <div class="field">
        <label class="field-label" for="clave-nueva">Contraseña nueva</label>
        <input id="clave-nueva" name="new-password" type="password" autocomplete="new-password" minLength={PASSWORD_MIN} value={next} required onInput={(event) => setNext(event.currentTarget.value)} />
        <span class="field-hint">Al menos {PASSWORD_MIN} caracteres.</span>
      </div>
      <div class="field">
        <label class="field-label" for="clave-repetida">Repite la contraseña nueva</label>
        <input id="clave-repetida" name="repeat-password" type="password" autocomplete="new-password" value={repeat} required onInput={(event) => setRepeat(event.currentTarget.value)} />
      </div>
      {error && <p class="alert alert-error" role="alert">{error}</p>}
      <button class="button button-primary" type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contraseña'}</button>
    </form>
  );
}
```

`admin/src/components/TopBar.jsx`:

```jsx
import { useState } from 'preact/hooks';
import { changesLabel } from '../lib/format.js';

const errorsText = (count) => (count === 1
  ? 'Hay 1 error que corregir antes de publicar.'
  : `Hay ${count} errores que corregir antes de publicar.`);

export function TopBar({ user, changes, errors, publishing = false, onDiscard, onHistory, onPublish, onShowErrors, onChangePassword, onUsers, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header class="topbar">
      <strong class="topbar-brand">Aquaswim</strong>
      <p class={`topbar-status${changes ? ' has-changes' : ''}`}>{changesLabel(changes)}</p>
      <div class="topbar-actions">
        <button class="button button-ghost" type="button" disabled={!changes || publishing} onClick={onDiscard}>Descartar cambios</button>
        {onHistory && <button class="button button-ghost" type="button" disabled={publishing} onClick={onHistory}>Historial</button>}
        {onPublish && (
          <button class="button button-primary" type="button" disabled={!changes || errors > 0 || publishing} onClick={onPublish}>
            {publishing ? 'Publicando…' : 'Publicar'}
          </button>
        )}
        <div class="menu">
          <button class="button button-ghost" type="button" aria-expanded={String(menuOpen)} onClick={() => setMenuOpen(!menuOpen)}>{user.name} ▾</button>
          {menuOpen && (
            <div class="menu-list" role="menu" onClick={() => setMenuOpen(false)}>
              <button type="button" role="menuitem" onClick={onChangePassword}>Cambiar contraseña</button>
              {user.role === 'admin' && onUsers && <button type="button" role="menuitem" onClick={onUsers}>Usuarios</button>}
              <button type="button" role="menuitem" onClick={onLogout}>Cerrar sesión</button>
            </div>
          )}
        </div>
      </div>
      {errors > 0 && (
        <p class="topbar-errors">
          {errorsText(errors)}
          {onShowErrors && <> <button class="button-link" type="button" onClick={onShowErrors}>Ir al primero</button></>}
        </p>
      )}
    </header>
  );
}
```

- [ ] **Step 5: Create the first `Editor.jsx`**

`admin/src/components/Editor.jsx` (las Tasks 10, 11 y 12 lo reemplazan completo):

```jsx
/*
  Editor del contenido. Carga lo publicado, recupera el borrador guardado en
  este navegador y lo guarda en cada cambio. Si la sesión vence, pide entrar
  de nuevo sin perder nada.
*/
import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { validateContent } from '../../../src/content/schema.js';
import { editorReducer, initialState, pendingChanges } from '../lib/editor-state.js';
import { createDraftStore } from '../lib/draft.js';
import { withSession } from '../lib/session.js';
import { ApiError } from '../lib/api.js';
import { TopBar } from './TopBar.jsx';
import { Dialog } from './Dialog.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { LoginForm } from './LoginForm.jsx';
import { PasswordForm } from './PasswordForm.jsx';

const drafts = createDraftStore(window.localStorage);

export function Editor({ api, user, onLogout }) {
  const [state, dispatch] = useReducer(editorReducer, initialState);
  const [loadError, setLoadError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [relogin, setRelogin] = useState(null);
  const pendingLogin = useRef(null);

  // Si varias peticiones vencen a la vez, todas esperan el mismo reingreso.
  const askLogin = () => {
    pendingLogin.current ??= new Promise((resolve, reject) => setRelogin({ resolve, reject }))
      .finally(() => { pendingLogin.current = null; });
    return pendingLogin.current;
  };
  const call = (action) => withSession(action, askLogin);

  async function load() {
    setLoadError('');
    try {
      const { content, commit } = await call(() => api.content());
      dispatch({ type: 'loaded', content, commit, stored: drafts.load() });
    } catch (error) {
      setLoadError(error.message);
    }
  }
  useEffect(() => { load(); }, []);

  const changes = useMemo(() => (state.draft ? pendingChanges(state) : 0), [state]);
  const validation = useMemo(
    () => (state.draft ? validateContent(state.draft) : { errors: [], warnings: [] }),
    [state.draft]
  );

  useEffect(() => {
    if (!state.draft) return;
    if (changes > 0) drafts.save({ content: state.draft, baseCommit: state.baseCommit });
    else drafts.clear();
  }, [state, changes]);

  const discard = () => {
    dispatch({ type: 'discard' });
    setDialog(null);
  };

  const reloginDialog = relogin && (
    <Dialog title="Tu sesión venció">
      <p>Vuelve a entrar para continuar. Tus cambios siguen guardados en este navegador.</p>
      <LoginForm api={api} initialUsername={user.username} onLoggedIn={() => { relogin.resolve(); setRelogin(null); }} />
      <button
        class="button button-link"
        type="button"
        onClick={() => {
          relogin.reject(new ApiError(401, 'Inicia sesión para continuar.', { code: 'loginCancelled' }));
          setRelogin(null);
        }}
      >
        Cancelar
      </button>
    </Dialog>
  );

  if (loadError || !state.draft) {
    return (
      <div class="screen-message">
        {loadError
          ? <><p>{loadError}</p><button class="button" type="button" onClick={load}>Reintentar</button></>
          : <p>Cargando el contenido…</p>}
        {reloginDialog}
      </div>
    );
  }

  return (
    <div class="editor">
      <TopBar
        user={user}
        changes={changes}
        errors={validation.errors.length}
        onDiscard={() => setDialog('discard')}
        onChangePassword={() => setDialog('password')}
        onLogout={onLogout}
      />
      {notice && <p class="notice" role="status">{notice} <button class="button-link" type="button" onClick={() => setNotice('')}>Cerrar</button></p>}
      <main class="workspace">
        <p class="pane-empty">Las secciones y el formulario llegan en el siguiente paso.</p>
      </main>
      {dialog === 'discard' && (
        <ConfirmDialog
          title="Descartar cambios"
          message="Se borrarán todos los cambios sin publicar y volverás a la versión que está en la web."
          confirmLabel="Descartar cambios"
          danger
          onConfirm={discard}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'password' && (
        <Dialog title="Cambiar contraseña" onClose={() => setDialog(null)}>
          <PasswordForm api={api} onDone={() => { setDialog(null); setNotice('Tu contraseña se cambió.'); }} />
        </Dialog>
      )}
      {reloginDialog}
    </div>
  );
}
```

- [ ] **Step 6: Create the app and mount it**

`admin/src/app.jsx`:

```jsx
/*
  Arranque del panel: averigua si hay sesión y muestra el inicio de sesión,
  el cambio de contraseña obligatorio o el editor.
*/
import { useEffect, useState } from 'preact/hooks';
import { createApi } from './lib/api.js';
import { LoginForm } from './components/LoginForm.jsx';
import { PasswordForm } from './components/PasswordForm.jsx';
import { Editor } from './components/Editor.jsx';

const api = createApi({ fetch: (...args) => window.fetch(...args) });

export function App() {
  const [screen, setScreen] = useState({ name: 'loading' });

  const showUser = (user) => setScreen(user.mustChangePassword ? { name: 'password', user } : { name: 'editor', user });

  useEffect(() => {
    api.session()
      .then(({ user }) => showUser(user))
      .catch((error) => setScreen(error.status === 401 ? { name: 'login' } : { name: 'error', message: error.message }));
  }, []);

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // Si no hay conexión, la sesión vence sola; se vuelve igual al inicio.
    }
    setScreen({ name: 'login' });
  };

  if (screen.name === 'loading') return <p class="screen-message">Cargando el panel…</p>;
  if (screen.name === 'error') {
    return (
      <div class="screen-message">
        <p>{screen.message}</p>
        <button class="button" type="button" onClick={() => window.location.reload()}>Reintentar</button>
      </div>
    );
  }
  if (screen.name === 'login') {
    return (
      <main class="auth">
        <div class="auth-card">
          <h1>Panel de Aquaswim</h1>
          <LoginForm api={api} onLoggedIn={showUser} />
        </div>
      </main>
    );
  }
  if (screen.name === 'password') {
    return (
      <main class="auth">
        <div class="auth-card">
          <h1>Crea tu contraseña</h1>
          <p>Antes de empezar, cambia la contraseña temporal por una tuya.</p>
          <PasswordForm api={api} onDone={showUser} />
          <button class="button-link" type="button" onClick={logout}>Cerrar sesión</button>
        </div>
      </main>
    );
  }
  return <Editor api={api} user={screen.user} onLogout={logout} />;
}
```

Reemplaza `admin/src/main.jsx` completo por:

```jsx
import { render } from 'preact';
import { App } from './app.jsx';
import './styles.css';

render(<App />, document.getElementById('app'));
```

- [ ] **Step 7: Run the tests**

Run: `npm run test:e2e`
Expected: PASS, las 2 pruebas.

Run: `npm test`
Expected: PASS, incluida `tests/build.test.js`.

- [ ] **Step 8: Commit**

```bash
git add admin/src package.json tests/e2e/panel.e2e.js
git commit -m "Agrega el arranque del panel: inicio de sesión, contraseña obligatoria y barra superior"
```

---

### Task 10: Secciones y formularios

El panel ya edita todo el contenido. A la izquierda va la lista de secciones: se reordenan arrastrando o con flechas, se ocultan con el ojo, y debajo están los ajustes generales. Al centro va el formulario generado desde el esquema. Cada campo muestra su error o advertencia, y las listas permiten agregar, quitar y mover elementos dentro de su mínimo y máximo. Las imágenes se preparan en el navegador y quedan guardadas hasta publicar.

**Files:**
- Create: en `admin/src/components/`, los archivos `Issues.jsx`, `ImageField.jsx`, `fields.jsx`, `SectionForm.jsx` y `SectionList.jsx`
- Modify: `admin/src/components/Editor.jsx` (reemplazo completo), `tests/e2e/panel.e2e.js`

**Interfaces:**
- Consumes:
  - del esquema: `SECTION_TYPES`, `SETTINGS_FIELDS` y `sectionDefinition`;
  - `pathKey`, `getIn` (Task 4);
  - `indexIssues`, `errorsUnder` (Task 4);
  - las acciones del reductor (Task 4);
  - `processImage`, `ImageError`, `ACCEPTED_TYPES` (Task 6);
  - `createImageStore` (Task 6);
  - `imagePaths` (Task 7);
  - `Icon` (Task 9).
- Produces:
  - **Componentes:**
    - `<Issues issue id>`, `<ErrorBadge count>`.
    - `<ImageField field id value issue imageUrls onImageAdded onChange>`.
    - `<Fields fields path value ctx>`, con `ctx = { issues, dispatch, imageUrls, onImageAdded }`. Cada control tiene `id="campo-<pathKey>"`, la misma ruta que usa `validateContent`.
    - `<SectionForm content selection issues dispatch imageUrls onImageAdded onBack>`.
    - `<SectionList content selection issues onSelect dispatch>`.
    - Una selección es `{ kind: 'section', type }` o `{ kind: 'settings', key }`.
  - **Nombres accesibles que usan las pruebas:**
    - en la lista de secciones: `Ocultar <Sección>`, `Mostrar <Sección>`, `Subir <Sección>` y `Bajar <Sección>`;
    - en las listas: `Agregar a <Lista>` y `Eliminar <elemento>`;
    - el botón del formulario `Volver a las secciones`.
  - **Clases:** `.form-title`, `.list-item`, `.list-item-title`, `.image-thumb`, `.field-error`, `.section-row.is-selected` y `.badge-error`.
  - **Editor:** las imágenes pendientes se muestran con direcciones `blob:` que salen de IndexedDB, y descartar quita las que ya no se usan.

- [ ] **Step 1: Write the failing end-to-end tests**

Agrega al final de `tests/e2e/panel.e2e.js`:

```js
test('edita un campo, lo guarda en el navegador y lo descarta', async () => {
  const { context, page } = await openPanel();
  const eyebrow = page.getByLabel('Antetítulo', { exact: true });
  const original = await eyebrow.inputValue();
  await eyebrow.fill('Clases para todas las edades');
  await waitForText(page.locator('.topbar-status'), '1 cambio sin publicar');
  await page.reload();
  await waitForText(page.locator('.topbar-status'), '1 cambio sin publicar');
  assert.equal(await page.getByLabel('Antetítulo', { exact: true }).inputValue(), 'Clases para todas las edades');
  await page.getByRole('button', { name: 'Descartar cambios' }).click();
  await page.getByRole('dialog', { name: 'Descartar cambios' }).getByRole('button', { name: 'Descartar cambios' }).click();
  await waitForText(page.locator('.topbar-status'), 'Todo publicado');
  assert.equal(await page.getByLabel('Antetítulo', { exact: true }).inputValue(), original);
  await context.close();
});

test('un campo obligatorio vacío muestra su error y la barra lo cuenta', async () => {
  const { context, page } = await openPanel();
  await page.getByLabel('Antetítulo', { exact: true }).fill('');
  await waitForText(page.locator('.field-error'), 'Este campo es obligatorio.');
  await waitForText(page.locator('.topbar-errors'), 'Hay 1 error que corregir antes de publicar.');
  await waitForText(page.locator('.section-row.is-selected .badge-error'), '1');
  await context.close();
});

test('oculta una sección y agrega un programa con foto que sigue ahí al recargar', async () => {
  const { context, page } = await openPanel();
  await page.getByRole('button', { name: 'Ocultar Programas' }).click();
  await page.getByRole('button', { name: 'Mostrar Programas' }).waitFor();
  await page.getByRole('button', { name: 'Programas', exact: true }).click();
  await waitForText(page.locator('.form-title'), 'Programas');

  await page.getByRole('button', { name: 'Agregar a Programas' }).click();
  const item = page.locator('.list-item').last();
  await item.getByLabel('Nombre', { exact: true }).fill('Natación para adultos');
  await item.getByLabel('Antetítulo', { exact: true }).fill('Adultos');
  await item.getByLabel('Descripción corta', { exact: true }).fill('Técnica y resistencia a tu ritmo.');
  await item.getByLabel('Foto', { exact: true }).setInputFiles(join(ROOT, 'public/media/pool.webp'));
  await item.locator('.image-thumb[src^="blob:"]').waitFor();
  await item.getByLabel('Descripción de la foto (para accesibilidad)', { exact: true }).fill('Adultos nadando en la piscina');
  await item.getByLabel('Enlace al formulario de inscripción', { exact: true }).fill('https://forms.gle/prueba');
  await item.getByLabel('Texto del botón', { exact: true }).fill('Inscribirme');
  await page.locator('.topbar-errors').waitFor({ state: 'detached' });

  await page.reload();
  await page.getByRole('button', { name: 'Mostrar Programas' }).waitFor();
  await page.getByRole('button', { name: 'Programas', exact: true }).click();
  const items = page.locator('.list-item');
  await items.nth(5).waitFor();
  assert.equal(await items.count(), 6);
  await items.last().locator('.list-item-title').click();
  await items.last().locator('.image-thumb[src^="blob:"]').waitFor();
  await context.close();
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npm run test:e2e`
Expected: las 2 pruebas de la Task 9 pasan. Las 3 nuevas fallan porque no hay formulario: no existe el campo «Antetítulo» ni el botón «Ocultar Programas».

- [ ] **Step 3: Create `admin/src/components/Issues.jsx`**

```jsx
/** Errores (bloquean la publicación) y advertencias (no bloquean) de un campo. */
export function Issues({ issue, id }) {
  if (!issue || (issue.errors.length === 0 && issue.warnings.length === 0)) return null;
  return (
    <div id={id}>
      {issue.errors.map((message, index) => <p class="field-error" key={`e${index}`}>{message}</p>)}
      {issue.warnings.map((message, index) => <p class="field-warning" key={`w${index}`}>{message}</p>)}
    </div>
  );
}

/** Contador rojo de errores; el texto oculto lo hace entendible para lectores de pantalla. */
export function ErrorBadge({ count }) {
  if (!count) return null;
  return (
    <span class="badge badge-error">
      {count}
      <span class="visually-hidden">{count === 1 ? ' error' : ' errores'}</span>
    </span>
  );
}
```

- [ ] **Step 4: Create `admin/src/components/ImageField.jsx`**

```jsx
/*
  Campo de imagen. La foto elegida se reduce (o se recorta, si el campo lo
  pide) y se convierte en el navegador. Queda guardada en este navegador con
  la ruta que tendrá al publicarse, y el borrador apunta a esa ruta. Si la
  foto no sirve, el error aparece aquí y el borrador no cambia.
*/
import { useState } from 'preact/hooks';
import { processImage, ImageError, ACCEPTED_TYPES } from '../lib/images.js';
import { Issues } from './Issues.jsx';

export function ImageField({ field, id, value = '', issue, imageUrls, onImageAdded, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const labelId = `${id}-etiqueta`;
  const problemsId = `${id}-problemas`;
  const src = value ? (imageUrls[value] ?? value) : '';

  const choose = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const { blob, path } = await processImage(file, { crop: field.crop ?? null });
      await onImageAdded(path, blob);
      onChange(path);
    } catch (failure) {
      setError(failure instanceof ImageError ? failure.message : 'No se pudo usar esta imagen. Prueba con otra.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div class="field">
      <span class="field-label" id={labelId}>{field.label}</span>
      <div class="image-picker">
        {src ? <img class="image-thumb" src={src} alt="" /> : <span class="image-thumb image-empty">Sin imagen</span>}
        <input
          class="visually-hidden"
          type="file"
          id={id}
          accept={ACCEPTED_TYPES.join(',')}
          aria-labelledby={labelId}
          aria-describedby={problemsId}
          aria-invalid={issue?.errors.length ? 'true' : undefined}
          disabled={busy}
          onChange={choose}
        />
        <label class="button" for={id}>{busy ? 'Preparando la imagen…' : value ? 'Cambiar imagen' : 'Elegir imagen'}</label>
      </div>
      {field.crop && <span class="field-hint">Se recorta al centro a {field.crop[0]} × {field.crop[1]} px.</span>}
      {error && <p class="field-error" role="alert">{error}</p>}
      <Issues issue={issue} id={problemsId} />
    </div>
  );
}
```

- [ ] **Step 5: Create `admin/src/components/fields.jsx`**

`Fields` y `ListField` van juntos porque se usan entre sí: una lista contiene campos y un campo puede ser una lista.

```jsx
/*
  Formulario generado desde el esquema. Cada control tiene el id
  "campo-<ruta>", la misma ruta que usa validateContent, así el panel puede
  llevar a la persona al primer campo con error.
*/
import { useState } from 'preact/hooks';
import { pathKey } from '../lib/paths.js';
import { errorsUnder } from '../lib/content-tools.js';
import { Issues, ErrorBadge } from './Issues.jsx';
import { ImageField } from './ImageField.jsx';
import { Icon } from './Icon.jsx';

const fieldId = (path) => `campo-${pathKey(path)}`;

export function Fields({ fields, path, value, ctx }) {
  return fields.map((field) => (
    <Field key={field.key} field={field} path={[...path, field.key]} value={value?.[field.key]} ctx={ctx} />
  ));
}

function Field({ field, path, value, ctx }) {
  const id = fieldId(path);
  const issue = ctx.issues.get(pathKey(path));
  const set = (next) => ctx.dispatch({ type: 'edit', path, value: next });
  switch (field.type) {
    case 'text':
    case 'url':
    case 'textarea':
      return <TextField field={field} id={id} value={value ?? ''} issue={issue} onChange={set} />;
    case 'boolean':
      return (
        <div class="field field-check">
          <label>
            <input type="checkbox" id={id} checked={value === true} onChange={(event) => set(event.currentTarget.checked)} />
            {field.label}
          </label>
          <Issues issue={issue} />
        </div>
      );
    case 'icon':
      return (
        <div class="field">
          <label class="field-label" for={id}>{field.label}</label>
          <select id={id} value={value} onChange={(event) => set(event.currentTarget.value)}>
            {Object.entries(field.options).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <Issues issue={issue} />
        </div>
      );
    case 'image':
      return (
        <ImageField field={field} id={id} value={value} issue={issue} imageUrls={ctx.imageUrls} onImageAdded={ctx.onImageAdded} onChange={set} />
      );
    case 'group':
      return (
        <fieldset class="group">
          <legend>{field.label}</legend>
          <Issues issue={issue} />
          <Fields fields={field.fields} path={path} value={value} ctx={ctx} />
        </fieldset>
      );
    case 'list':
      return <ListField field={field} path={path} value={value ?? []} issue={issue} ctx={ctx} />;
    default:
      return null;
  }
}

function TextField({ field, id, value, issue, onChange }) {
  const multiline = field.type === 'textarea';
  const Control = multiline ? 'textarea' : 'input';
  const problemsId = `${id}-problemas`;
  const optional = !field.required && !/opcional/i.test(field.label);
  return (
    <div class="field">
      <label class="field-label" for={id}>
        {field.label}
        {optional && <span class="optional"> (opcional)</span>}
      </label>
      <Control
        id={id}
        type={multiline ? undefined : 'text'}
        inputMode={field.type === 'url' ? 'url' : undefined}
        rows={multiline ? 3 : undefined}
        value={value}
        aria-invalid={issue?.errors.length ? 'true' : undefined}
        aria-describedby={issue ? problemsId : undefined}
        onInput={(event) => onChange(event.currentTarget.value)}
      />
      {field.max && <span class="field-count">{value.length}/{field.max}</span>}
      <Issues issue={issue} id={problemsId} />
    </div>
  );
}

function ListField({ field, path, value, issue, ctx }) {
  // Tarjetas abiertas por posición. Una tarjeta con errores siempre se ve abierta.
  const [open, setOpen] = useState(() => new Set());
  const toggle = (index) => setOpen((current) => {
    const next = new Set(current);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    return next;
  });
  const move = (from, to) => {
    ctx.dispatch({ type: 'listMove', path, from, to });
    setOpen((current) => new Set([...current].map((index) => {
      if (index === from) return to;
      if (index === to) return from;
      return index;
    })));
  };
  const remove = (index) => {
    ctx.dispatch({ type: 'listRemove', path, field, index });
    setOpen((current) => new Set([...current].filter((position) => position !== index).map((position) => (position > index ? position - 1 : position))));
  };
  const add = () => {
    ctx.dispatch({ type: 'listAdd', path, field });
    setOpen((current) => new Set(current).add(value.length));
  };

  return (
    <fieldset class="list">
      <legend>{field.label} <span class="list-count">({value.length} de {field.max})</span></legend>
      <Issues issue={issue} />
      {value.map((item, index) => {
        const itemPath = [...path, index];
        const errors = errorsUnder(ctx.issues, itemPath);
        const expanded = open.has(index) || errors > 0;
        const title = String(item?.[field.itemLabel] ?? '').trim() || `Elemento ${index + 1}`;
        return (
          <div class="list-item" key={index}>
            <div class="list-item-header">
              <button class="list-item-title" type="button" aria-expanded={String(expanded)} onClick={() => toggle(index)}>
                {title}
                <ErrorBadge count={errors} />
              </button>
              <button class="icon-button" type="button" aria-label={`Subir ${title}`} disabled={index === 0} onClick={() => move(index, index - 1)}>
                <Icon name="up" />
              </button>
              <button class="icon-button" type="button" aria-label={`Bajar ${title}`} disabled={index === value.length - 1} onClick={() => move(index, index + 1)}>
                <Icon name="down" />
              </button>
              <button class="icon-button" type="button" aria-label={`Eliminar ${title}`} disabled={value.length <= field.min} onClick={() => remove(index)}>
                <Icon name="trash" />
              </button>
            </div>
            {expanded && (
              <div class="list-item-body">
                <Fields fields={field.fields} path={itemPath} value={item} ctx={ctx} />
              </div>
            )}
          </div>
        );
      })}
      {value.length < field.max && (
        <button class="button" type="button" aria-label={`Agregar a ${field.label}`} onClick={add}>
          <Icon name="plus" /> Agregar
        </button>
      )}
    </fieldset>
  );
}
```

- [ ] **Step 6: Create `admin/src/components/SectionForm.jsx`**

```jsx
/* Formulario de la sección o del grupo de ajustes elegido. */
import { SETTINGS_FIELDS, sectionDefinition } from '../../../src/content/schema.js';
import { getIn } from '../lib/paths.js';
import { Fields } from './fields.jsx';
import { Icon } from './Icon.jsx';

function resolve(content, selection) {
  if (selection.kind === 'settings') {
    const group = SETTINGS_FIELDS.find((item) => item.key === selection.key);
    return group ? { title: group.label, fields: group.fields, path: ['settings', group.key], hidden: false } : null;
  }
  const index = content.sections.findIndex((item) => item.type === selection.type);
  const definition = sectionDefinition(selection.type);
  if (index < 0 || !definition) return null;
  return { title: definition.label, fields: definition.fields, path: ['sections', index], hidden: !content.sections[index].visible };
}

export function SectionForm({ content, selection, issues, dispatch, imageUrls, onImageAdded, onBack }) {
  const target = resolve(content, selection);
  if (!target) return <p class="pane-empty">Elige una sección para editarla.</p>;
  const ctx = { issues, dispatch, imageUrls, onImageAdded };
  return (
    <section aria-labelledby="form-title">
      {onBack && (
        <button class="button button-ghost back-to-list" type="button" onClick={onBack}>
          <Icon name="back" /> Volver a las secciones
        </button>
      )}
      <h2 class="form-title" id="form-title">{target.title}</h2>
      {target.hidden && <p class="alert alert-info">Esta sección está oculta: no se ve en la web hasta que la muestres.</p>}
      <Fields fields={target.fields} path={target.path} value={getIn(content, target.path)} ctx={ctx} />
    </section>
  );
}
```

- [ ] **Step 7: Create `admin/src/components/SectionList.jsx`**

```jsx
/*
  Secciones del sitio y grupos de ajustes generales. La portada va siempre
  primero y no se oculta. Las demás se reordenan arrastrando o con las
  flechas, y se ocultan con el ojo. La selección guarda el tipo de sección,
  así sigue en la misma sección después de reordenar.
*/
import { useState } from 'preact/hooks';
import { SETTINGS_FIELDS, sectionDefinition } from '../../../src/content/schema.js';
import { errorsUnder } from '../lib/content-tools.js';
import { ErrorBadge } from './Issues.jsx';
import { Icon } from './Icon.jsx';

export function SectionList({ content, selection, issues, onSelect, dispatch }) {
  const [dragging, setDragging] = useState(null);
  const last = content.sections.length - 1;
  const move = (from, to) => dispatch({ type: 'sectionMove', from, to });

  return (
    <nav aria-label="Secciones del sitio">
      <h2 class="pane-title">Secciones</h2>
      <ol class="sections">
        {content.sections.map((item, index) => {
          const label = sectionDefinition(item.type)?.label ?? String(item.type);
          const fixed = index === 0;
          const selected = selection.kind === 'section' && selection.type === item.type;
          const classes = ['section-row', selected && 'is-selected', !item.visible && 'is-hidden', dragging === index && 'is-dragging']
            .filter(Boolean)
            .join(' ');
          return (
            <li
              key={item.type}
              class={classes}
              draggable={!fixed}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', String(index));
                setDragging(index);
              }}
              onDragOver={(event) => {
                if (dragging !== null && !fixed) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragging !== null) move(dragging, index);
                setDragging(null);
              }}
              onDragEnd={() => setDragging(null)}
            >
              <button class="section-name" type="button" aria-current={selected ? 'true' : undefined} onClick={() => onSelect({ kind: 'section', type: item.type })}>
                {label}
                <ErrorBadge count={errorsUnder(issues, ['sections', index])} />
              </button>
              {!item.visible && <span class="section-state">Oculta</span>}
              {!fixed && (
                <span class="section-tools">
                  <button class="icon-button" type="button" aria-label={`${item.visible ? 'Ocultar' : 'Mostrar'} ${label}`} onClick={() => dispatch({ type: 'sectionToggle', index })}>
                    <Icon name={item.visible ? 'eye' : 'eyeOff'} />
                  </button>
                  <button class="icon-button" type="button" aria-label={`Subir ${label}`} disabled={index === 1} onClick={() => move(index, index - 1)}>
                    <Icon name="up" />
                  </button>
                  <button class="icon-button" type="button" aria-label={`Bajar ${label}`} disabled={index === last} onClick={() => move(index, index + 1)}>
                    <Icon name="down" />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <h2 class="pane-title">Ajustes generales</h2>
      <ul class="sections">
        {SETTINGS_FIELDS.map((group) => {
          const selected = selection.kind === 'settings' && selection.key === group.key;
          return (
            <li key={group.key} class={`section-row${selected ? ' is-selected' : ''}`}>
              <button class="section-name" type="button" aria-current={selected ? 'true' : undefined} onClick={() => onSelect({ kind: 'settings', key: group.key })}>
                {group.label}
                <ErrorBadge count={errorsUnder(issues, ['settings', group.key])} />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
```

- [ ] **Step 8: Replace `admin/src/components/Editor.jsx`**

Reemplaza el archivo completo por:

```jsx
/*
  Editor del contenido. Carga lo publicado, recupera el borrador guardado en
  este navegador y lo guarda en cada cambio. Las imágenes elegidas quedan en
  IndexedDB hasta publicarse. Si la sesión vence, pide entrar de nuevo sin
  perder nada.
*/
import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { validateContent } from '../../../src/content/schema.js';
import { editorReducer, initialState, pendingChanges } from '../lib/editor-state.js';
import { indexIssues } from '../lib/content-tools.js';
import { createDraftStore } from '../lib/draft.js';
import { createImageStore } from '../lib/image-store.js';
import { imagePaths } from '../lib/publisher.js';
import { withSession } from '../lib/session.js';
import { ApiError } from '../lib/api.js';
import { TopBar } from './TopBar.jsx';
import { Dialog } from './Dialog.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { LoginForm } from './LoginForm.jsx';
import { PasswordForm } from './PasswordForm.jsx';
import { SectionList } from './SectionList.jsx';
import { SectionForm } from './SectionForm.jsx';

const drafts = createDraftStore(window.localStorage);
const imageStore = createImageStore();

export function Editor({ api, user, onLogout }) {
  const [state, dispatch] = useReducer(editorReducer, initialState);
  const [loadError, setLoadError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [relogin, setRelogin] = useState(null);
  const [selection, setSelection] = useState({ kind: 'section', type: 'hero' });
  const [imageUrls, setImageUrls] = useState({});
  const pendingLogin = useRef(null);

  // Si varias peticiones vencen a la vez, todas esperan el mismo reingreso.
  const askLogin = () => {
    pendingLogin.current ??= new Promise((resolve, reject) => setRelogin({ resolve, reject }))
      .finally(() => { pendingLogin.current = null; });
    return pendingLogin.current;
  };
  const call = (action) => withSession(action, askLogin);

  async function load() {
    setLoadError('');
    try {
      const { content, commit } = await call(() => api.content());
      dispatch({ type: 'loaded', content, commit, stored: drafts.load() });
    } catch (error) {
      setLoadError(error.message);
    }
  }
  useEffect(() => { load(); }, []);

  // Las imágenes pendientes de este navegador se muestran con direcciones blob:.
  useEffect(() => {
    (async () => {
      const urls = {};
      for (const path of await imageStore.keys()) urls[path] = URL.createObjectURL(await imageStore.get(path));
      setImageUrls((current) => ({ ...urls, ...current }));
    })().catch(() => {
      // Sin IndexedDB las fotos nuevas no se pueden guardar: el campo de imagen lo avisa al elegir una.
    });
  }, []);

  const changes = useMemo(() => (state.draft ? pendingChanges(state) : 0), [state]);
  const validation = useMemo(
    () => (state.draft ? validateContent(state.draft) : { errors: [], warnings: [] }),
    [state.draft]
  );
  const issues = useMemo(() => indexIssues(validation), [validation]);

  useEffect(() => {
    if (!state.draft) return;
    if (changes > 0) drafts.save({ content: state.draft, baseCommit: state.baseCommit });
    else drafts.clear();
  }, [state, changes]);

  const addImage = async (path, blob) => {
    await imageStore.put(path, blob);
    setImageUrls((urls) => (urls[path] ? urls : { ...urls, [path]: URL.createObjectURL(blob) }));
  };

  // Deja en el navegador solo las imágenes pendientes que siguen haciendo falta.
  const keepImages = async (keep) => {
    await imageStore.prune(keep);
    setImageUrls((urls) => {
      const next = {};
      for (const [path, url] of Object.entries(urls)) {
        if (keep.has(path)) next[path] = url;
        else URL.revokeObjectURL(url);
      }
      return next;
    });
  };

  const discard = () => {
    dispatch({ type: 'discard' });
    keepImages(imagePaths(state.published.content)).catch(() => {});
    setDialog(null);
  };

  const reloginDialog = relogin && (
    <Dialog title="Tu sesión venció">
      <p>Vuelve a entrar para continuar. Tus cambios siguen guardados en este navegador.</p>
      <LoginForm api={api} initialUsername={user.username} onLoggedIn={() => { relogin.resolve(); setRelogin(null); }} />
      <button
        class="button button-link"
        type="button"
        onClick={() => {
          relogin.reject(new ApiError(401, 'Inicia sesión para continuar.', { code: 'loginCancelled' }));
          setRelogin(null);
        }}
      >
        Cancelar
      </button>
    </Dialog>
  );

  if (loadError || !state.draft) {
    return (
      <div class="screen-message">
        {loadError
          ? <><p>{loadError}</p><button class="button" type="button" onClick={load}>Reintentar</button></>
          : <p>Cargando el contenido…</p>}
        {reloginDialog}
      </div>
    );
  }

  return (
    <div class="editor">
      <TopBar
        user={user}
        changes={changes}
        errors={validation.errors.length}
        onDiscard={() => setDialog('discard')}
        onChangePassword={() => setDialog('password')}
        onLogout={onLogout}
      />
      {notice && <p class="notice" role="status">{notice} <button class="button-link" type="button" onClick={() => setNotice('')}>Cerrar</button></p>}
      <div class="workspace">
        <aside class="pane pane-sections">
          <SectionList content={state.draft} selection={selection} issues={issues} onSelect={setSelection} dispatch={dispatch} />
        </aside>
        <main class="pane pane-form">
          <SectionForm
            content={state.draft}
            selection={selection}
            issues={issues}
            dispatch={dispatch}
            imageUrls={imageUrls}
            onImageAdded={addImage}
          />
        </main>
        <section class="pane pane-preview" aria-label="Vista previa">
          <p class="pane-empty">La vista previa llega en el siguiente paso.</p>
        </section>
      </div>
      {dialog === 'discard' && (
        <ConfirmDialog
          title="Descartar cambios"
          message="Se borrarán todos los cambios sin publicar y volverás a la versión que está en la web."
          confirmLabel="Descartar cambios"
          danger
          onConfirm={discard}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'password' && (
        <Dialog title="Cambiar contraseña" onClose={() => setDialog(null)}>
          <PasswordForm api={api} onDone={() => { setDialog(null); setNotice('Tu contraseña se cambió.'); }} />
        </Dialog>
      )}
      {reloginDialog}
    </div>
  );
}
```

- [ ] **Step 9: Run the tests**

Run: `npm run test:e2e`
Expected: PASS, las 5 pruebas.

Run: `npm test`
Expected: PASS.

- [ ] **Step 10: Try it by hand**

Run: `npm run dev`. Abre `http://localhost:5173/admin/` y entra con `admin` / `panel-de-prueba`. Comprueba:
1. Arrastra «Metodología» encima de «Quiénes somos»: el orden cambia y la barra dice «1 cambio sin publicar».
2. La portada no se puede arrastrar ni tiene ojo ni flechas.
3. En «Buscadores y redes sociales», elige una foto horizontal para «Imagen al compartir»: la miniatura aparece y la pista dice «Se recorta al centro a 1200 × 630 px».
4. Un archivo `.gif` da el error «Elige una foto en formato JPG, PNG o WebP.» y el borrador no cambia.

Detén el servidor.

- [ ] **Step 11: Commit**

```bash
git add admin/src/components tests/e2e/panel.e2e.js
git commit -m "Agrega la lista de secciones y los formularios del panel generados desde el esquema"
```

---

### Task 11: Vista previa en vivo

La tercera columna muestra la web real con el borrador. Se actualiza 150 ms después de cada cambio, se ve en ancho de escritorio (1280 px) o de celular (390 px), y resalta la sección que se edita. Un clic en la vista previa abre el formulario de esa sección. En el celular, editar y la vista previa van en pestañas.

**Files:**
- Create: `admin/src/components/PreviewPane.jsx`
- Modify: `admin/src/components/Editor.jsx`, `tests/e2e/panel.e2e.js`

**Interfaces:**
- Consumes:
  - `MESSAGE` y `fromSameOrigin` (Task 8);
  - la página `/admin/preview.html` (Task 8);
  - el `Editor` de la Task 10.
- Produces:
  - `<PreviewPane content imageUrls focusIndex onPick>` y `PREVIEW_DEBOUNCE_MS = 150`. Dentro tiene `iframe.preview-frame`, con el título «Vista previa de la web», y los botones «Escritorio» y «Celular».
  - En el editor:
    - las pestañas `role="tab"` «Editar» y «Vista previa», que solo se ven en pantallas de 960 px o menos;
    - en el celular, elegir una sección abre su formulario, y «Volver a las secciones» regresa a la lista;
    - `select(selection)` elige y muestra el formulario; `pick(target)` atiende los clics de la vista previa.

- [ ] **Step 1: Write the failing end-to-end tests**

Agrega al final de `tests/e2e/panel.e2e.js`:

```js
test('la vista previa muestra los cambios y saca del menú una sección oculta', async () => {
  const { context, page } = await openPanel();
  const preview = page.frameLocator('.preview-frame');
  await page.getByLabel('Título, primera línea', { exact: true }).fill('Nadamos contigo');
  await waitForText(preview.locator('#hero-title'), 'Nadamos contigo');
  const navLink = preview.locator('.main-nav a[href="#programas"]').first();
  await navLink.waitFor();
  await page.getByRole('button', { name: 'Ocultar Programas' }).click();
  await navLink.waitFor({ state: 'detached' });
  await context.close();
});

test('un clic en la vista previa abre el formulario de esa sección', async () => {
  const { context, page } = await openPanel();
  const team = page.frameLocator('.preview-frame').locator('#equipo');
  await team.waitFor();
  await team.dispatchEvent('click');
  await waitForText(page.locator('.form-title'), 'Equipo');
  await context.close();
});

test('en el celular, editar y la vista previa van en pestañas', async () => {
  const { context, page } = await openPanel({ viewport: { width: 390, height: 844 } });
  const list = page.locator('.pane-sections');
  const form = page.locator('.pane-form');
  await list.waitFor();
  assert.equal(await form.isVisible(), false);
  await page.getByRole('button', { name: 'Equipo', exact: true }).click();
  await waitForText(page.locator('.form-title'), 'Equipo');
  assert.equal(await list.isVisible(), false);
  await page.getByRole('button', { name: 'Volver a las secciones' }).click();
  await list.waitFor();
  await page.getByRole('tab', { name: 'Vista previa' }).click();
  await page.frameLocator('.preview-frame').locator('#hero-title').waitFor();
  assert.equal(await list.isVisible(), false);
  await page.getByRole('tab', { name: 'Editar' }).click();
  await list.waitFor();
  await context.close();
});
```

`dispatchEvent('click')` dispara el clic directo sobre la sección. Así la prueba no depende de dónde queda la sección dentro del iframe reducido.

- [ ] **Step 2: Run them to verify they fail**

Run: `npm run test:e2e`
Expected: las 5 pruebas anteriores pasan. Las 3 nuevas fallan porque no existe `.preview-frame` ni las pestañas.

- [ ] **Step 3: Create `admin/src/components/PreviewPane.jsx`**

```jsx
/*
  Vista previa en vivo. Un iframe del mismo origen carga /admin/preview.html,
  que dibuja el borrador con el render del sitio. Le manda el borrador 150 ms
  después del último cambio y le avisa qué sección se edita. El iframe tiene
  el ancho real (1280 px o 390 px) y se reduce con transform para caber en la
  columna.
*/
import { useEffect, useRef, useState } from 'preact/hooks';
import { MESSAGE, fromSameOrigin } from '../preview/protocol.js';

export const PREVIEW_DEBOUNCE_MS = 150;
const VIEWPORTS = {
  desktop: { label: 'Escritorio', width: 1280 },
  mobile: { label: 'Celular', width: 390 }
};
const startingViewport = () => (window.matchMedia('(max-width: 960px)').matches ? 'mobile' : 'desktop');

export function PreviewPane({ content, imageUrls, focusIndex, onPick }) {
  const frame = useRef(null);
  const box = useRef(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [viewport, setViewport] = useState(startingViewport);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const post = (message) => frame.current?.contentWindow?.postMessage(message, window.location.origin);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== frame.current?.contentWindow || !fromSameOrigin(event)) return;
      const { type } = event.data;
      if (type === MESSAGE.ready) setReady(true);
      if (type === MESSAGE.rendered) setInvalid(false);
      if (type === MESSAGE.invalid) setInvalid(true);
      if (type === MESSAGE.pick) pickRef.current(event.data.target);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!ready) return undefined;
    const timer = setTimeout(() => post({ type: MESSAGE.render, content, images: imageUrls }), PREVIEW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [ready, content, imageUrls]);

  useEffect(() => {
    if (ready) post({ type: MESSAGE.focus, index: focusIndex });
  }, [ready, focusIndex]);

  const { width } = VIEWPORTS[viewport];
  // Oculta (pestaña de edición en el celular), la columna mide 0: no se reduce.
  const scale = size.width > 0 ? Math.min(1, size.width / width) : 1;
  const style = { width: `${width}px`, height: `${size.height / scale}px`, transform: `scale(${scale})` };

  return (
    <div class="preview">
      <div class="preview-toolbar">
        {Object.entries(VIEWPORTS).map(([key, option]) => (
          <button
            key={key}
            class={`button button-ghost${viewport === key ? ' is-active' : ''}`}
            type="button"
            aria-pressed={String(viewport === key)}
            onClick={() => setViewport(key)}
          >
            {option.label}
          </button>
        ))}
        {invalid && <span class="preview-note" role="status">Corrige los errores para actualizar la vista previa.</span>}
      </div>
      <div class="preview-box" ref={box}>
        {/* load llega después de que preview.js corrió: cubre el caso en que aq:ready llegó antes de escuchar. */}
        <iframe ref={frame} class="preview-frame" title="Vista previa de la web" src="/admin/preview.html" style={style} onLoad={() => setReady(true)} />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Connect the preview to the editor**

En `admin/src/components/Editor.jsx`, aplica estos cinco cambios.

1. Debajo de `import { SectionForm } from './SectionForm.jsx';`, agrega:

```jsx
import { PreviewPane } from './PreviewPane.jsx';
```

2. Reemplaza:

```jsx
  const [imageUrls, setImageUrls] = useState({});
  const pendingLogin = useRef(null);
```

por:

```jsx
  const [imageUrls, setImageUrls] = useState({});
  const [tab, setTab] = useState('edit');
  const [mobilePane, setMobilePane] = useState('list');
  const pendingLogin = useRef(null);
```

3. Reemplaza:

```jsx
  const discard = () => {
```

por:

```jsx
  // Elegir algo abre su formulario; en el celular, también cambia de pestaña.
  const select = (next) => {
    setSelection(next);
    setTab('edit');
    setMobilePane('form');
  };
  const pick = (target) => {
    if (target.kind === 'settings') return select(target);
    const type = state.draft.sections[target.index]?.type;
    if (type) select({ kind: 'section', type });
    return undefined;
  };

  const discard = () => {
```

4. Reemplaza:

```jsx
      <div class="workspace">
        <aside class="pane pane-sections">
          <SectionList content={state.draft} selection={selection} issues={issues} onSelect={setSelection} dispatch={dispatch} />
        </aside>
        <main class="pane pane-form">
          <SectionForm
            content={state.draft}
            selection={selection}
            issues={issues}
            dispatch={dispatch}
            imageUrls={imageUrls}
            onImageAdded={addImage}
          />
        </main>
        <section class="pane pane-preview" aria-label="Vista previa">
          <p class="pane-empty">La vista previa llega en el siguiente paso.</p>
        </section>
      </div>
```

por:

```jsx
      <div class="mobile-tabs" role="tablist" aria-label="Modo">
        <button class={`button${tab === 'edit' ? ' is-active' : ''}`} type="button" role="tab" aria-selected={String(tab === 'edit')} onClick={() => setTab('edit')}>
          Editar
        </button>
        <button class={`button${tab === 'preview' ? ' is-active' : ''}`} type="button" role="tab" aria-selected={String(tab === 'preview')} onClick={() => setTab('preview')}>
          Vista previa
        </button>
      </div>
      <div class="workspace" data-tab={tab} data-mobile-pane={mobilePane}>
        <aside class="pane pane-sections">
          <SectionList content={state.draft} selection={selection} issues={issues} onSelect={select} dispatch={dispatch} />
        </aside>
        <main class="pane pane-form">
          <SectionForm
            content={state.draft}
            selection={selection}
            issues={issues}
            dispatch={dispatch}
            imageUrls={imageUrls}
            onImageAdded={addImage}
            onBack={() => setMobilePane('list')}
          />
        </main>
        <section class="pane pane-preview" aria-label="Vista previa">
          <PreviewPane content={state.draft} imageUrls={imageUrls} focusIndex={focusIndex} onPick={pick} />
        </section>
      </div>
```

5. Justo antes del último `return (` del componente, el que empieza con `    <div class="editor">`, agrega:

```jsx
  const focused = selection.kind === 'section' ? state.draft.sections.findIndex((item) => item.type === selection.type) : -1;
  const focusIndex = focused >= 0 ? focused : null;

```

- [ ] **Step 5: Run the tests**

Run: `npm run test:e2e`
Expected: PASS, las 8 pruebas.

Run: `npm test`
Expected: PASS.

- [ ] **Step 6: Try it by hand**

Run: `npm run dev`, abre `http://localhost:5173/admin/` y entra. Comprueba:
1. Al escribir en un campo, la vista previa cambia casi al instante.
2. Al elegir «Sede», la vista previa baja hasta la sede y la marca con un contorno.
3. «Celular» muestra la web en 390 px, centrada.
4. Si vacías un campo obligatorio, la vista previa conserva lo último válido y avisa «Corrige los errores para actualizar la vista previa.».
5. La consola del navegador no muestra errores de CSP.

Detén el servidor.

- [ ] **Step 7: Commit**

```bash
git add admin/src/components/PreviewPane.jsx admin/src/components/Editor.jsx tests/e2e/panel.e2e.js
git commit -m "Agrega la vista previa en vivo del panel y las pestañas para celular"
```

---

### Task 12: Publicación, conflicto, historial y usuarios

El panel completo:
- **Publicar** sube las imágenes, envía el borrador y espera a que la web se actualice. Mientras la web se actualiza, se puede seguir editando.
- **Conflicto:** si alguien publicó mientras tanto, ofrece descargar el borrador o cargar la versión nueva.
- **Errores del servidor:** si el servidor rechaza el contenido, lleva al primer campo con error.
- **Historial:** restaura una versión anterior en el borrador.
- **Usuarios:** un administrador crea usuarios, les da una contraseña nueva o los elimina.

**Files:**
- Create: en `admin/src/components/`, los archivos `PublishDialog.jsx`, `ConflictDialog.jsx`, `HistoryDialog.jsx` y `UsersDialog.jsx`
- Modify: `admin/src/components/Editor.jsx` (reemplazo completo), `tests/e2e/panel.e2e.js`

**Interfaces:**
- Consumes:
  - `publishDraft`, `waitForDeploy`, `describePublishError` e `imagePaths` (Task 7);
  - `selectionFor` (Task 4);
  - `formatDate` y `draftFileName` (Task 5);
  - de la API: `history()` devuelve `{ publishes: [{ commit, username, name, date, summary }] }`, `historyContent(commit)` devuelve `{ commit, content }`, `users()` devuelve `{ users: [{ username, name, role, mustChangePassword, createdAt }] }`, `createUser()` devuelve `{ user, temporaryPassword }` y `resetPassword()` devuelve `{ temporaryPassword }`.
- Produces:
  - **Componentes:**
    - `<PublishDialog publishing onHide onClose onHistory>`, con `publishing = { step: 'uploading' | 'publishing' | 'deploying' | 'ready' | 'failed' | 'timeout' | 'error', message?, hidden? }`. Los títulos son «Publicando», «Publicado», «La web no se actualizó», «La web sigue actualizándose» y «No se pudo publicar».
    - `<ConflictDialog onDownload onReload onClose>`, con el título «Alguien publicó cambios».
    - `<HistoryDialog api call hasChanges onRestore onClose>`, con el título «Historial de publicaciones».
    - `<UsersDialog api call currentUser onClose>`, con el título «Usuarios» y la clase `.temp-password`.
  - **El editor final:**
    - publica;
    - suma los errores del servidor a los del navegador hasta el siguiente cambio;
    - lleva al primer error;
    - cuando la web ya está al día, deja en el navegador solo las imágenes pendientes que el borrador todavía usa y que no se publicaron.

- [ ] **Step 1: Write the failing end-to-end tests**

Agrega al final de `tests/e2e/panel.e2e.js`. Las pruebas que publican van al final del archivo, porque cambian el GitHub falso que comparten todas.

```js
async function publishAndWait(page) {
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  const done = page.getByRole('dialog', { name: 'Publicado', exact: true });
  await done.waitFor({ timeout: 30000 });
  await done.getByRole('button', { name: 'Listo' }).click();
}

test('un editor no ve la gestión de usuarios', async () => {
  const { context, page } = await openPanel({ user: DEV_USERS.editor });
  await page.locator('.menu > button').click();
  await page.getByRole('menuitem', { name: 'Cerrar sesión' }).waitFor();
  assert.equal(await page.getByRole('menuitem', { name: 'Usuarios' }).count(), 0);
  await context.close();
});

test('un administrador crea un usuario, que cambia su contraseña al entrar', async () => {
  const admin = await openPanel();
  await admin.page.locator('.menu > button').click();
  await admin.page.getByRole('menuitem', { name: 'Usuarios' }).click();
  const dialog = admin.page.getByRole('dialog', { name: 'Usuarios' });
  await dialog.getByLabel('Usuario', { exact: true }).fill('ana');
  await dialog.getByLabel('Nombre', { exact: true }).fill('Ana Prueba');
  await dialog.getByRole('button', { name: 'Crear usuario' }).click();
  const password = (await dialog.locator('.temp-password').textContent()).trim();
  await waitForText(dialog.locator('.user-item'), 'Ana Prueba');
  await admin.context.close();

  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${BASE}/admin/`);
  await login(page, { username: 'ana', password });
  await page.getByLabel('Contraseña actual', { exact: true }).fill(password);
  await page.getByLabel('Contraseña nueva', { exact: true }).fill('ana-clave-segura-1');
  await page.getByLabel('Repite la contraseña nueva', { exact: true }).fill('ana-clave-segura-1');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await waitForText(page.locator('.topbar-status'), 'Todo publicado');
  await context.close();
});

test('si alguien publicó mientras editabas, ofrece descargar el borrador o cargar la versión nueva', async () => {
  const first = await openPanel();
  const second = await openPanel();
  await first.page.getByLabel('Antetítulo', { exact: true }).fill('Publicado por la primera persona');
  await publishAndWait(first.page);

  await second.page.getByLabel('Antetítulo', { exact: true }).fill('Cambio de la segunda persona');
  await second.page.getByRole('button', { name: 'Publicar', exact: true }).click();
  const dialog = second.page.getByRole('dialog', { name: 'Alguien publicó cambios' });
  await waitForText(dialog, 'mientras editabas');
  const download = second.page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Descargar mi borrador' }).click();
  assert.match((await download).suggestedFilename(), /^borrador-aquaswim-\d{4}-\d{2}-\d{2}\.json$/);
  await dialog.getByRole('button', { name: 'Descartar mi borrador y cargar la versión nueva' }).click();
  await waitForText(second.page.locator('.topbar-status'), 'Todo publicado');
  assert.equal(await second.page.getByLabel('Antetítulo', { exact: true }).inputValue(), 'Publicado por la primera persona');
  await first.context.close();
  await second.context.close();
});

test('publica una imagen nueva aunque la sesión venza en medio', async () => {
  const { context, page } = await openPanel();
  await page.getByLabel('Imagen de fondo', { exact: true }).setInputFiles(join(ROOT, 'public/media/pool.webp'));
  await page.locator('.image-thumb[src^="blob:"]').waitFor();
  await context.clearCookies();
  await page.getByRole('button', { name: 'Publicar', exact: true }).click();
  const relogin = page.getByRole('dialog', { name: 'Tu sesión venció' });
  await relogin.getByLabel('Contraseña', { exact: true }).fill(DEV_USERS.admin.password);
  await relogin.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('dialog', { name: 'Publicado', exact: true }).waitFor({ timeout: 30000 });

  const { content } = await (await page.request.get(`${BASE}/api/content`)).json();
  const image = content.sections.find((item) => item.type === 'hero').image;
  assert.match(image, /^\/uploads\/[0-9a-f]{32}\.webp$/);
  const served = await page.request.get(`${BASE}${image}`);
  assert.equal(served.status(), 200);
  assert.equal(served.headers()['content-type'], 'image/webp');
  await context.close();
});

test('el historial restaura una versión anterior en el borrador', async () => {
  const { context, page } = await openPanel();
  await page.getByRole('button', { name: 'Historial' }).click();
  const dialog = page.getByRole('dialog', { name: 'Historial de publicaciones' });
  const items = dialog.locator('.history-item');
  await items.nth(1).waitFor();
  await items.last().getByRole('button', { name: 'Restaurar' }).click();
  await waitForText(page.locator('.notice'), 'Se cargó en tu borrador');
  await waitForText(page.locator('.topbar-status'), '1 cambio sin publicar');
  await context.close();
});
```

`page.request` comparte las cookies del contexto. Por eso, después de volver a entrar, puede leer `/api/content` con la sesión nueva.

- [ ] **Step 2: Run them to verify they fail**

Run: `npm run test:e2e`
Expected: las 8 pruebas anteriores pasan. Las 5 nuevas fallan porque el menú no tiene «Usuarios» y no existen los botones «Publicar» ni «Historial».

- [ ] **Step 3: Create `admin/src/components/PublishDialog.jsx`**

```jsx
/*
  Progreso de una publicación. Mientras la web se actualiza, se puede cerrar
  con «Seguir editando»: el editor avisa con una nota cuando termina.
*/
import { Dialog } from './Dialog.jsx';

const WORKING = {
  uploading: 'Subiendo las imágenes…',
  publishing: 'Guardando los cambios…',
  deploying: 'Actualizando la web. Suele tardar uno o dos minutos.'
};

export function PublishDialog({ publishing, onHide, onClose, onHistory }) {
  const { step, message } = publishing;

  if (WORKING[step]) {
    return (
      <Dialog title="Publicando">
        <p class="publish-progress" role="status"><span class="spinner" aria-hidden="true" />{WORKING[step]}</p>
        {step === 'deploying' && (
          <>
            <p>Puedes seguir editando mientras tanto: te avisaremos cuando la web esté al día.</p>
            <div class="dialog-actions">
              <button class="button" type="button" onClick={onHide}>Seguir editando</button>
            </div>
          </>
        )}
      </Dialog>
    );
  }

  if (step === 'ready') {
    return (
      <Dialog title="Publicado" onClose={onClose}>
        <p class="alert alert-success">Los cambios ya están en la web.</p>
        <div class="dialog-actions">
          <a class="button" href="/" target="_blank" rel="noopener">Ver la web</a>
          <button class="button button-primary" type="button" onClick={onClose}>Listo</button>
        </div>
      </Dialog>
    );
  }

  if (step === 'failed' || step === 'timeout') {
    const failed = step === 'failed';
    return (
      <Dialog title={failed ? 'La web no se actualizó' : 'La web sigue actualizándose'} onClose={onClose}>
        <p class={`alert ${failed ? 'alert-error' : 'alert-info'}`}>
          {failed
            ? 'Los cambios se guardaron, pero la web no se pudo actualizar. Sigue en línea la versión anterior.'
            : 'Está tardando más de lo normal. Revisa el historial en unos minutos.'}
        </p>
        <div class="dialog-actions">
          <button class="button" type="button" onClick={onHistory}>Ver historial</button>
          <button class="button button-primary" type="button" onClick={onClose}>Cerrar</button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title="No se pudo publicar" onClose={onClose}>
      <p class="alert alert-error" role="alert">{message}</p>
      <p>Tu borrador sigue guardado en este navegador.</p>
      <div class="dialog-actions">
        <button class="button button-primary" type="button" onClick={onClose}>Cerrar</button>
      </div>
    </Dialog>
  );
}
```

- [ ] **Step 4: Create `admin/src/components/ConflictDialog.jsx`**

```jsx
import { useState } from 'preact/hooks';
import { Dialog } from './Dialog.jsx';

/** Otra persona publicó desde que se cargó este borrador: no se pisa su trabajo. */
export function ConflictDialog({ onDownload, onReload, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reload = async () => {
    setBusy(true);
    setError('');
    try {
      await onReload();
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <Dialog title="Alguien publicó cambios" onClose={onClose}>
      <p>Alguien publicó cambios mientras editabas. Para no borrar su trabajo, tu borrador no se publicó.</p>
      <p>Descarga tu borrador como archivo para no perderlo. Luego carga la versión nueva y repite tus cambios.</p>
      {error && <p class="alert alert-error" role="alert">{error}</p>}
      <div class="dialog-actions dialog-actions-column">
        <button class="button" type="button" onClick={onDownload}>Descargar mi borrador</button>
        <button class="button button-danger" type="button" disabled={busy} onClick={reload}>
          Descartar mi borrador y cargar la versión nueva
        </button>
      </div>
    </Dialog>
  );
}
```

- [ ] **Step 5: Create `admin/src/components/HistoryDialog.jsx`**

```jsx
/*
  Publicaciones hechas desde el panel, de la más reciente a la más antigua.
  Restaurar carga esa versión en el borrador; la web no cambia hasta publicar.
*/
import { useEffect, useState } from 'preact/hooks';
import { formatDate } from '../lib/format.js';
import { Dialog } from './Dialog.jsx';

export function HistoryDialog({ api, call, hasChanges, onRestore, onClose }) {
  const [publishes, setPublishes] = useState(null);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    call(() => api.history())
      .then((result) => setPublishes(result.publishes))
      .catch((failure) => setError(failure.message));
  }, []);

  const restore = async (entry) => {
    if (hasChanges && confirming !== entry.commit) {
      setConfirming(entry.commit);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { content } = await call(() => api.historyContent(entry.commit));
      onRestore(content, entry);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <Dialog title="Historial de publicaciones" onClose={onClose} wide>
      {error && <p class="alert alert-error" role="alert">{error}</p>}
      {!publishes && !error && <p>Cargando…</p>}
      {publishes?.length === 0 && <p>Todavía no hay publicaciones hechas desde el panel.</p>}
      {publishes?.length > 0 && (
        <>
          <p>Restaurar carga esa versión en tu borrador. La web no cambia hasta que publiques.</p>
          <ul class="history">
            {publishes.map((entry) => (
              <li class="history-item" key={entry.commit}>
                <div>
                  <strong>{formatDate(entry.date)}</strong> · {entry.name}
                  <p class="history-summary">{entry.summary.length ? entry.summary.join(', ') : 'Sin cambios en el contenido'}</p>
                  {confirming === entry.commit && <p class="field-warning">Tus cambios sin publicar se reemplazarán por esta versión.</p>}
                </div>
                <button class="button" type="button" disabled={busy} onClick={() => restore(entry)}>
                  {confirming === entry.commit ? 'Sí, restaurar' : 'Restaurar'}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  );
}
```

- [ ] **Step 6: Create `admin/src/components/UsersDialog.jsx`**

```jsx
/*
  Gestión de usuarios (solo administradores). Al crear un usuario o darle
  una contraseña nueva, la contraseña temporal se muestra una sola vez. La
  persona la cambia al entrar. Nadie puede eliminarse ni reiniciarse a sí mismo.
*/
import { useEffect, useState } from 'preact/hooks';
import { Dialog } from './Dialog.jsx';

const ROLE_LABELS = { admin: 'Administrador', editor: 'Editor' };
const EMPTY_FORM = { username: '', name: '', role: 'editor' };

export function UsersDialog({ api, call, currentUser, onClose }) {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [secret, setSecret] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = () => call(() => api.users())
    .then((result) => setUsers(result.users))
    .catch((failure) => setError(failure.message));
  useEffect(() => { load(); }, []);

  const run = async (work) => {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  const create = (event) => {
    event.preventDefault();
    run(async () => {
      const { user, temporaryPassword } = await call(() => api.createUser(form));
      setSecret({ name: user.name, password: temporaryPassword });
      setForm(EMPTY_FORM);
      await load();
    });
  };

  // Eliminar y crear una contraseña nueva piden un segundo clic para confirmar.
  const act = (user, action) => {
    if (confirming?.username !== user.username || confirming.action !== action) {
      setConfirming({ username: user.username, action });
      return;
    }
    setConfirming(null);
    run(async () => {
      if (action === 'reset') {
        const { temporaryPassword } = await call(() => api.resetPassword(user.username));
        setSecret({ name: user.name, password: temporaryPassword });
      } else {
        await call(() => api.deleteUser(user.username));
        await load();
      }
    });
  };

  return (
    <Dialog title="Usuarios" onClose={onClose} wide>
      {secret && (
        <div class="alert alert-success" role="status">
          <p>Contraseña temporal de {secret.name}. Compártela por un medio privado: deberá cambiarla al entrar. No se vuelve a mostrar.</p>
          <p class="temp-password">{secret.password}</p>
        </div>
      )}
      {error && <p class="alert alert-error" role="alert">{error}</p>}
      {!users && !error && <p>Cargando…</p>}
      {users && (
        <ul class="users">
          {users.map((item) => {
            const self = item.username === currentUser.username;
            const asking = confirming?.username === item.username ? confirming.action : null;
            return (
              <li class="user-item" key={item.username}>
                <div>
                  <strong>{item.name}</strong>
                  <p class="user-meta">
                    {item.username} · {ROLE_LABELS[item.role]}
                    {item.mustChangePassword ? ' · Debe cambiar su contraseña' : ''}
                    {self ? ' · Tú' : ''}
                  </p>
                  {asking === 'reset' && <p class="field-warning">Se creará una contraseña temporal nueva para {item.name}. La actual dejará de funcionar.</p>}
                  {asking === 'delete' && <p class="field-warning">{item.name} ya no podrá entrar al panel.</p>}
                </div>
                {!self && (
                  <div class="dialog-actions">
                    <button class="button" type="button" disabled={busy} onClick={() => act(item, 'reset')}>
                      {asking === 'reset' ? 'Sí, crear contraseña' : 'Nueva contraseña'}
                    </button>
                    <button class="button button-danger" type="button" disabled={busy} onClick={() => act(item, 'delete')}>
                      {asking === 'delete' ? 'Sí, eliminar' : 'Eliminar'}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <form class="stack user-form" onSubmit={create}>
        <h3>Nuevo usuario</h3>
        <div class="field">
          <label class="field-label" for="nuevo-usuario">Usuario</label>
          <input id="nuevo-usuario" autocomplete="off" required value={form.username} onInput={(event) => setForm({ ...form, username: event.currentTarget.value })} />
          <span class="field-hint">De 3 a 32 caracteres: letras minúsculas, números, punto, guion o guion bajo.</span>
        </div>
        <div class="field">
          <label class="field-label" for="nuevo-nombre">Nombre</label>
          <input id="nuevo-nombre" autocomplete="off" required maxLength={60} value={form.name} onInput={(event) => setForm({ ...form, name: event.currentTarget.value })} />
        </div>
        <div class="field">
          <label class="field-label" for="nuevo-rol">Rol</label>
          <select id="nuevo-rol" value={form.role} onChange={(event) => setForm({ ...form, role: event.currentTarget.value })}>
            <option value="editor">Editor: edita y publica</option>
            <option value="admin">Administrador: además maneja los usuarios</option>
          </select>
        </div>
        <button class="button button-primary" type="submit" disabled={busy}>Crear usuario</button>
      </form>
    </Dialog>
  );
}
```

- [ ] **Step 7: Replace `admin/src/components/Editor.jsx`**

Reemplaza el archivo completo por la versión final:

```jsx
/*
  Editor del contenido: lista de secciones, formulario, vista previa y
  publicación. Carga lo publicado, recupera el borrador guardado en este
  navegador y lo guarda en cada cambio. Las imágenes elegidas quedan en
  IndexedDB hasta que la web publicada las tiene. Si la sesión vence, pide
  entrar de nuevo sin perder nada y repite lo que se estaba haciendo.
*/
import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { validateContent } from '../../../src/content/schema.js';
import { editorReducer, initialState, pendingChanges } from '../lib/editor-state.js';
import { indexIssues, selectionFor } from '../lib/content-tools.js';
import { createDraftStore } from '../lib/draft.js';
import { createImageStore } from '../lib/image-store.js';
import { imagePaths, publishDraft, waitForDeploy, describePublishError } from '../lib/publisher.js';
import { draftFileName, formatDate } from '../lib/format.js';
import { withSession } from '../lib/session.js';
import { ApiError } from '../lib/api.js';
import { TopBar } from './TopBar.jsx';
import { Dialog } from './Dialog.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { LoginForm } from './LoginForm.jsx';
import { PasswordForm } from './PasswordForm.jsx';
import { SectionList } from './SectionList.jsx';
import { SectionForm } from './SectionForm.jsx';
import { PreviewPane } from './PreviewPane.jsx';
import { PublishDialog } from './PublishDialog.jsx';
import { ConflictDialog } from './ConflictDialog.jsx';
import { HistoryDialog } from './HistoryDialog.jsx';
import { UsersDialog } from './UsersDialog.jsx';

const drafts = createDraftStore(window.localStorage);
const imageStore = createImageStore();
const WORKING = new Set(['uploading', 'publishing', 'deploying']);
// Avisos cuando la persona cerró el progreso con «Seguir editando».
const DONE_NOTICE = {
  ready: 'Publicado: los cambios ya están en la web.',
  failed: 'La web no se pudo actualizar con la última publicación. Revisa el historial.',
  timeout: 'La web está tardando en actualizarse. Revisa el historial en unos minutos.'
};

export function Editor({ api, user, onLogout }) {
  const [state, dispatch] = useReducer(editorReducer, initialState);
  const [loadError, setLoadError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [relogin, setRelogin] = useState(null);
  const [selection, setSelection] = useState({ kind: 'section', type: 'hero' });
  const [imageUrls, setImageUrls] = useState({});
  const [tab, setTab] = useState('edit');
  const [mobilePane, setMobilePane] = useState('list');
  const [publishing, setPublishing] = useState(null);
  const [serverErrors, setServerErrors] = useState([]);
  const [focusPath, setFocusPath] = useState(null);
  const pendingLogin = useRef(null);
  const progressHidden = useRef(false);
  const latestDraft = useRef(null);
  latestDraft.current = state.draft;

  // Si varias peticiones vencen a la vez, todas esperan el mismo reingreso.
  const askLogin = () => {
    pendingLogin.current ??= new Promise((resolve, reject) => setRelogin({ resolve, reject }))
      .finally(() => { pendingLogin.current = null; });
    return pendingLogin.current;
  };
  const call = (action) => withSession(action, askLogin);

  async function load() {
    setLoadError('');
    try {
      const { content, commit } = await call(() => api.content());
      dispatch({ type: 'loaded', content, commit, stored: drafts.load() });
    } catch (error) {
      setLoadError(error.message);
    }
  }
  useEffect(() => { load(); }, []);

  // Las imágenes pendientes de este navegador se muestran con direcciones blob:.
  useEffect(() => {
    (async () => {
      const urls = {};
      for (const path of await imageStore.keys()) urls[path] = URL.createObjectURL(await imageStore.get(path));
      setImageUrls((current) => ({ ...urls, ...current }));
    })().catch(() => {
      // Sin IndexedDB las fotos nuevas no se pueden guardar: el campo de imagen lo avisa al elegir una.
    });
  }, []);

  const changes = useMemo(() => (state.draft ? pendingChanges(state) : 0), [state]);
  const validation = useMemo(
    () => (state.draft ? validateContent(state.draft) : { errors: [], warnings: [] }),
    [state.draft]
  );
  const issues = useMemo(
    () => indexIssues({ errors: [...validation.errors, ...serverErrors], warnings: validation.warnings }),
    [validation, serverErrors]
  );

  useEffect(() => {
    if (!state.draft) return;
    if (changes > 0) drafts.save({ content: state.draft, baseCommit: state.baseCommit });
    else drafts.clear();
  }, [state, changes]);

  // Los errores del servidor valen para el borrador que se envió: el siguiente cambio los quita.
  useEffect(() => { setServerErrors([]); }, [state.draft]);

  useEffect(() => {
    if (!focusPath) return;
    const field = document.getElementById(`campo-${focusPath}`);
    field?.scrollIntoView({ block: 'center' });
    field?.focus();
    setFocusPath(null);
  }, [focusPath]);

  const addImage = async (path, blob) => {
    await imageStore.put(path, blob);
    setImageUrls((urls) => (urls[path] ? urls : { ...urls, [path]: URL.createObjectURL(blob) }));
  };

  // Deja en el navegador solo las imágenes pendientes que siguen haciendo falta.
  const keepImages = async (keep) => {
    await imageStore.prune(keep);
    setImageUrls((urls) => {
      const next = {};
      for (const [path, url] of Object.entries(urls)) {
        if (keep.has(path)) next[path] = url;
        else URL.revokeObjectURL(url);
      }
      return next;
    });
  };

  // Elegir algo abre su formulario; en el celular, también cambia de pestaña.
  const select = (next) => {
    setSelection(next);
    setTab('edit');
    setMobilePane('form');
  };
  const pick = (target) => {
    if (target.kind === 'settings') return select(target);
    const type = state.draft.sections[target.index]?.type;
    if (type) select({ kind: 'section', type });
    return undefined;
  };
  const showFirstError = (errors) => {
    const first = errors.find((issue) => selectionFor(state.draft, issue.path));
    if (!first) return;
    select(selectionFor(state.draft, first.path));
    setFocusPath(first.path);
  };

  const discard = () => {
    dispatch({ type: 'discard' });
    keepImages(imagePaths(state.published.content)).catch(() => {});
    setDialog(null);
  };

  const downloadDraft = () => {
    const blob = new Blob([`${JSON.stringify(state.draft, null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: draftFileName() }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const reloadLatest = async () => {
    const { content, commit } = await call(() => api.content());
    dispatch({ type: 'reloaded', content, commit });
    await keepImages(imagePaths(content)).catch(() => {});
    setDialog(null);
    setNotice('Cargaste la versión publicada más reciente.');
  };

  const restore = (content, entry) => {
    dispatch({ type: 'restore', content });
    setDialog(null);
    setNotice(`Se cargó en tu borrador la versión del ${formatDate(entry.date)}. Revísala y publica para volver a ella.`);
  };

  async function publish() {
    const content = state.draft;
    progressHidden.current = false;
    setNotice('');
    setPublishing({ step: 'uploading' });
    let result;
    try {
      result = await call(() => publishDraft({
        api,
        imageStore,
        content,
        baseCommit: state.baseCommit,
        onStep: (step) => setPublishing({ step })
      }));
    } catch (error) {
      const problem = describePublishError(error);
      if (problem.kind === 'conflict') {
        setPublishing(null);
        setDialog('conflict');
      } else if (problem.kind === 'invalid') {
        setPublishing(null);
        setServerErrors(problem.errors);
        setNotice(problem.errors.find((issue) => !issue.path)?.message ?? problem.message);
        showFirstError(problem.errors);
      } else {
        setPublishing({ step: 'error', message: problem.message });
      }
      return;
    }

    dispatch({ type: 'accepted', content, commit: result.commit });
    setPublishing((current) => ({ step: 'deploying', hidden: current?.hidden }));
    let outcome;
    try {
      outcome = await call(() => waitForDeploy({ api, commit: result.commit }));
    } catch {
      outcome = 'timeout';
    }
    if (outcome === 'ready') {
      // Ya publicadas, las imágenes se sirven desde /uploads: en el navegador quedan solo las que faltan por publicar.
      const published = imagePaths(content);
      const pending = [...imagePaths(latestDraft.current)].filter((path) => !published.has(path));
      await keepImages(new Set(pending)).catch(() => {});
    }
    if (progressHidden.current) {
      setPublishing(null);
      setNotice(DONE_NOTICE[outcome]);
    } else {
      setPublishing({ step: outcome });
    }
  }

  const hideProgress = () => {
    progressHidden.current = true;
    setPublishing((current) => ({ ...current, hidden: true }));
  };

  const reloginDialog = relogin && (
    <Dialog title="Tu sesión venció">
      <p>Vuelve a entrar para continuar. Tus cambios siguen guardados en este navegador.</p>
      <LoginForm api={api} initialUsername={user.username} onLoggedIn={() => { relogin.resolve(); setRelogin(null); }} />
      <button
        class="button button-link"
        type="button"
        onClick={() => {
          relogin.reject(new ApiError(401, 'Inicia sesión para continuar.', { code: 'loginCancelled' }));
          setRelogin(null);
        }}
      >
        Cancelar
      </button>
    </Dialog>
  );

  if (loadError || !state.draft) {
    return (
      <div class="screen-message">
        {loadError
          ? <><p>{loadError}</p><button class="button" type="button" onClick={load}>Reintentar</button></>
          : <p>Cargando el contenido…</p>}
        {reloginDialog}
      </div>
    );
  }

  const busy = Boolean(publishing && WORKING.has(publishing.step));
  const allErrors = [...validation.errors, ...serverErrors];
  const focused = selection.kind === 'section' ? state.draft.sections.findIndex((item) => item.type === selection.type) : -1;
  const focusIndex = focused >= 0 ? focused : null;

  return (
    <div class="editor">
      <TopBar
        user={user}
        changes={changes}
        errors={allErrors.length}
        publishing={busy}
        onDiscard={() => setDialog('discard')}
        onHistory={() => setDialog('history')}
        onPublish={publish}
        onShowErrors={() => showFirstError(allErrors)}
        onChangePassword={() => setDialog('password')}
        onUsers={() => setDialog('users')}
        onLogout={onLogout}
      />
      {notice && <p class="notice" role="status">{notice} <button class="button-link" type="button" onClick={() => setNotice('')}>Cerrar</button></p>}
      <div class="mobile-tabs" role="tablist" aria-label="Modo">
        <button class={`button${tab === 'edit' ? ' is-active' : ''}`} type="button" role="tab" aria-selected={String(tab === 'edit')} onClick={() => setTab('edit')}>
          Editar
        </button>
        <button class={`button${tab === 'preview' ? ' is-active' : ''}`} type="button" role="tab" aria-selected={String(tab === 'preview')} onClick={() => setTab('preview')}>
          Vista previa
        </button>
      </div>
      <div class="workspace" data-tab={tab} data-mobile-pane={mobilePane}>
        <aside class="pane pane-sections">
          <SectionList content={state.draft} selection={selection} issues={issues} onSelect={select} dispatch={dispatch} />
        </aside>
        <main class="pane pane-form">
          <SectionForm
            content={state.draft}
            selection={selection}
            issues={issues}
            dispatch={dispatch}
            imageUrls={imageUrls}
            onImageAdded={addImage}
            onBack={() => setMobilePane('list')}
          />
        </main>
        <section class="pane pane-preview" aria-label="Vista previa">
          <PreviewPane content={state.draft} imageUrls={imageUrls} focusIndex={focusIndex} onPick={pick} />
        </section>
      </div>
      {dialog === 'discard' && (
        <ConfirmDialog
          title="Descartar cambios"
          message="Se borrarán todos los cambios sin publicar y volverás a la versión que está en la web."
          confirmLabel="Descartar cambios"
          danger
          onConfirm={discard}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'password' && (
        <Dialog title="Cambiar contraseña" onClose={() => setDialog(null)}>
          <PasswordForm api={api} onDone={() => { setDialog(null); setNotice('Tu contraseña se cambió.'); }} />
        </Dialog>
      )}
      {dialog === 'conflict' && <ConflictDialog onDownload={downloadDraft} onReload={reloadLatest} onClose={() => setDialog(null)} />}
      {dialog === 'history' && (
        <HistoryDialog api={api} call={call} hasChanges={changes > 0} onRestore={restore} onClose={() => setDialog(null)} />
      )}
      {dialog === 'users' && <UsersDialog api={api} call={call} currentUser={user} onClose={() => setDialog(null)} />}
      {publishing && !publishing.hidden && (
        <PublishDialog
          publishing={publishing}
          onHide={hideProgress}
          onClose={() => setPublishing(null)}
          onHistory={() => { setPublishing(null); setDialog('history'); }}
        />
      )}
      {reloginDialog}
    </div>
  );
}
```

El diálogo de reingreso va al final: si la sesión vence durante una publicación, se abre encima del progreso.

- [ ] **Step 8: Run the tests**

Run: `npm run test:e2e`
Expected: PASS, las 13 pruebas.

Run: `npm test`
Expected: PASS.

- [ ] **Step 9: Try it by hand**

Run: `npm run dev`, abre `http://localhost:5173/admin/` y entra como `admin`. Comprueba:
1. Cambia un texto y publica. El progreso pasa por «Guardando los cambios…» y «Actualizando la web…». Cierra con «Seguir editando»: unos segundos después aparece la nota «Publicado: los cambios ya están en la web.».
2. Historial muestra esa publicación con tu nombre y «Portada».
3. Usuarios: crea un editor, dale «Nueva contraseña» (pide confirmar con un segundo clic) y elimínalo.
4. Vacía un campo obligatorio: «Publicar» queda desactivado y «Ir al primero» lleva al campo.

Detén el servidor.

- [ ] **Step 10: Commit**

```bash
git add admin/src/components tests/e2e/panel.e2e.js
git commit -m "Agrega al panel la publicación, el aviso de conflicto, el historial y la gestión de usuarios"
```

---

### Task 13: Documentación y verificación final

**Files:**
- Modify: `README.md`, `docs/superpowers/specs/2026-12-18-panel-admin-design.md`, `tests/build.test.js`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: el README explica cómo usar y probar el panel. Una prueba vigila que el build no lleve datos de prueba.

- [ ] **Step 1: Guard the build against test data**

`npm run dev` carga el backend de prueba, con sus contraseñas conocidas. Esta prueba vigila que nada de eso llegue al build. Es una prueba de resguardo: pasa desde el principio y falla si alguien importa `tests/fakes/` desde el panel.

En `tests/build.test.js`:

1. Reemplaza la línea:

```js
import { mkdtempSync, readFileSync } from 'node:fs';
```

por:

```js
import { mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
```

2. Al final de la prueba, justo antes del `});` que la cierra, agrega:

```js
  // El backend de prueba y sus contraseñas solo existen en `npm run dev`.
  for (const file of readdirSync(outDir, { recursive: true })) {
    const path = join(outDir, file);
    if (statSync(path).isFile() && /\.(js|html)$/.test(file)) {
      assert.ok(!readFileSync(path, 'utf8').includes('panel-de-prueba'), `${file} contiene datos de prueba`);
    }
  }
```

Run: `node --test tests/build.test.js`
Expected: PASS.

- [ ] **Step 2: Document the panel in the README**

En `README.md`:

1. Reemplaza:

```markdown
El panel de administración (`/admin`, en construcción) usa una API propia en
```

por:

```markdown
El panel de administración (`/admin`) usa una API propia en
```

2. Justo antes de `## API del panel`, agrega:

````markdown
## Panel de administración

En `/admin`, el personal de Aquaswim edita todo el contenido del sitio sin
tocar código. Puede cambiar textos, imágenes, programas, reels y enlaces,
reordenar u ocultar secciones y editar los ajustes generales. Mientras edita,
ve la web real en una vista previa en vivo, en escritorio y en celular.

- **Borrador.** Los cambios quedan como borrador en el navegador de cada
  persona, también las fotos elegidas, hasta que los publica. Cerrar la
  pestaña no los pierde.
- **Publicar.** Valida el contenido, sube las imágenes y hace un commit en
  GitHub. Vercel actualiza la web en uno o dos minutos, y el panel avisa
  cuando termina.
- **Conflictos.** Si otra persona publicó mientras tanto, el panel no pisa su
  trabajo: ofrece descargar el borrador o cargar la versión nueva.
- **Historial.** Lista las publicaciones hechas desde el panel y permite
  restaurar cualquiera en el borrador.
- **Usuarios.** Un administrador los crea y los elimina, y les da contraseñas
  temporales. Un editor solo edita y publica.

Probar el panel en local, sin credenciales:

```bash
npm run dev
```

Abre `http://localhost:5173/admin/` y entra con `admin` / `panel-de-prueba`
(administrador) o `editor` / `editor-de-prueba` (editor). En desarrollo, la
API usa un Redis y un GitHub en memoria (`tests/fakes/backend.js`): publicar
no toca el repositorio real y todo se reinicia al detener el servidor. Si
entras desde un teléfono por la IP de la red local, el inicio de sesión no
funciona, porque la cookie de sesión exige HTTPS. En el teléfono, prueba con
una vista previa de Vercel.

Pruebas del panel:

- `npm test` corre la lógica del panel, junto con el resto de las pruebas.
- `npm run test:e2e` abre Chrome y recorre el panel de punta a punta: entrar,
  editar, ver la vista previa, publicar, resolver un conflicto, restaurar
  desde el historial y crear usuarios. Busca Chrome en
  `C:\Program Files\Google\Chrome\Application\chrome.exe`; en otro sistema,
  indica la ruta con `CHROME_PATH`.
````

3. En la tabla de `## Estructura`, debajo de la fila de `server/`, agrega:

```markdown
| `admin/` | El panel (`/admin`, con Preact) y su página de vista previa |
| `src/content/changes.js` | Qué secciones cambiaron entre dos versiones del contenido |
| `vite-plugin-panel-dev.js` | En `npm run dev`, la API del panel sobre Redis y GitHub en memoria |
```

- [ ] **Step 3: Update the spec's file structure**

En `docs/superpowers/specs/2026-12-18-panel-admin-design.md`, sección 9, reemplaza:

```text
src/content/schema.js      esquema compartido (panel y servidor)
```

por:

```text
src/content/schema.js      esquema compartido (panel y servidor)
src/content/changes.js     resumen de cambios (panel y servidor)
```

y reemplaza:

```text
admin/src/                 app Preact del panel
```

por:

```text
admin/src/                 app Preact del panel y script de la vista previa
vite-plugin-panel-dev.js   API del panel en memoria para npm run dev
```

- [ ] **Step 4: Run everything**

Run: `npm test`
Expected: PASS, todas, incluida `tests/build.test.js`.

Run: `npm run test:e2e`
Expected: PASS, las 13 pruebas.

Run: `npm run build`
Expected: termina sin errores, y `dist/admin/index.html` y `dist/admin/preview.html` existen.

Run: `git status --short`
Expected: solo los archivos de este paso, más `?? myairbridge-bmuzjZ2RRZQ.zip`, que no se agrega.

- [ ] **Step 5: Commit**

```bash
git add README.md docs/superpowers/specs/2026-12-18-panel-admin-design.md tests/build.test.js
git commit -m "Documenta el panel /admin y vigila que el build no lleve datos de prueba"
```

---

### Task 14 (manual, con el usuario): Probar el panel en una vista previa de Vercel

Esta tarea no la hace un subagente. La hace el controlador junto con el usuario, y cada push requiere su autorización expresa.

En las vistas previas, `CONTENT_BRANCH` es `panel-pruebas`: el panel publica en esa rama, y Vercel despliega cada publicación en `https://aquaswim-git-panel-pruebas-awad-f8a0.vercel.app`. Por eso el panel se prueba en el despliegue de `panel-pruebas`. Si se probara en el de `panel-admin`, «Ver la web» abriría un despliegue que no cambia al publicar.

Redis es uno solo para producción y vistas previas. Por eso los usuarios y las sesiones son los mismos en las dos, y cambiar una contraseña en la vista previa la cambia también en producción. El historial sí se guarda aparte por rama (`publishes:panel-pruebas`).

- [ ] **Step 1: Ask for authorization and push**

Pregunta al usuario si autoriza dos cosas:
1. el push de `panel-admin`;
2. actualizar `panel-pruebas` con el panel.

Si las autoriza:

```bash
git push origin panel-admin
git fetch origin
git checkout panel-pruebas
git pull --ff-only origin panel-pruebas
git merge --no-edit panel-admin
git push origin panel-pruebas
git checkout panel-admin
```

`panel-pruebas` tiene los commits de la prueba de la etapa 2, que cambiaron y luego revirtieron `content/site.json`. Si el merge da conflicto en ese archivo, conserva la versión de `panel-pruebas` (`git checkout --ours content/site.json`). Termina el merge con `git add content/site.json` y `git commit --no-edit`.

Espera a que el despliegue de `panel-pruebas` esté listo en Vercel.

- [ ] **Step 2: Walk through it with the user**

El usuario abre `https://aquaswim-git-panel-pruebas-awad-f8a0.vercel.app/admin` con su sesión de Vercel iniciada. Si no tiene sesión, Vercel muestra su página de protección. Luego recorre:
1. **Entrar:** entra como `giorgio` con la contraseña temporal y la cambia por una propia. Así se cierra el pendiente de la etapa 2.
2. **Vista previa:** cambia un texto y una foto, y ve los dos cambios en la vista previa, en «Escritorio» y en «Celular».
3. **Publicar:** el panel avisa «Publicado» en uno o dos minutos. «Ver la web» muestra el cambio.
4. **Historial:** restaura la versión anterior y publica.
5. **Usuarios:** crea un usuario de prueba, entra con él en una ventana privada, cambia su contraseña y luego lo elimina.
6. **Teléfono:** abre `/admin` desde su teléfono y prueba las pestañas «Editar» y «Vista previa».

Mientras tanto, el controlador revisa en GitHub tres cosas:
- los commits llegan a `panel-pruebas` con el autor «Panel Aquaswim»;
- `main` no cambió;
- las imágenes quedan en `public/uploads/`.

- [ ] **Step 3: Check the headers**

```bash
curl -sI https://aquaswim-git-panel-pruebas-awad-f8a0.vercel.app/admin -H "x-vercel-protection-bypass: <secreto que da el usuario>"
```

Expected: `200`, con `x-robots-tag: noindex, nofollow`, `content-security-policy` igual a la de las Global Constraints y `referrer-policy: same-origin`. El secreto de bypass no se escribe en archivos ni en el repositorio.

- [ ] **Step 4: Decide the merge with the user**

Presenta las opciones con superpowers:finishing-a-development-branch. Un merge a `main` publica el panel en producción, en `https://www.corporacionaquaswim.com/admin`, y ahí `CONTENT_BRANCH` es `main`: desde ese momento, cada publicación del panel cambia la web real. Solo se hace con autorización expresa.

Después del merge, si el usuario lo autoriza:
- borra `panel-pruebas` o déjala para futuras pruebas;
- actualiza la memoria `panel-admin-pendientes` con el estado final.
