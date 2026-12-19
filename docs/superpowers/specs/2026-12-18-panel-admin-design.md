# Panel de administración de contenido

Fecha: 2026-12-18
Estado: aprobado

## Problema

Todo el contenido de la landing está escrito a mano en `index.html`. Cualquier
cambio (un texto, una foto, un reel, el enlace de un formulario) pasa por un
desarrollador, un commit y un push. Aquaswim necesita hacer esos cambios por su
cuenta, ver cómo queda la página antes de publicarla y publicarla sin tocar el
repositorio.

## Alcance

Incluye:

- Editar todo el contenido: textos, cifras, imágenes, programas, reels,
  enlaces a formularios, redes, WhatsApp, sede y SEO.
- Cambiar la estructura: reordenar y ocultar secciones; agregar, quitar y
  reordenar elementos dentro de las listas.
- Vista previa en vivo, en escritorio y en celular, con la página real.
- Publicar directo: cualquier usuario con sesión publica, sin aprobación.
- Historial con restauración.
- Usuarios con usuario y contraseña propios del panel.

Queda fuera, y puede agregarse después:

- Cambiar colores, tipografías o el diseño de las secciones.
- Crear secciones de tipos nuevos o páginas nuevas.
- Publicación programada.
- Verificación en dos pasos.
- Edición simultánea en tiempo real.
- Limpieza de imágenes sin uso.

## Decisión

Panel propio dentro del mismo proyecto, con el contenido en el repositorio.

- El contenido pasa a `content/site.json`.
- Una sola función de render convierte ese JSON en el HTML del sitio, tanto al
  compilar como en la vista previa.
- El panel vive en `/admin` y publica haciendo un commit a GitHub. Vercel
  despliega como hoy.

Se descartaron:

- **CMS basado en git (Decap, Sveltia)**: exige una cuenta de GitHub para cada
  editor, lo que contradice el requisito de usuario y contraseña. Además, la
  vista previa es aproximada salvo que se reescriban las plantillas.
- **CMS en la nube (Sanity, Storyblok)**: obliga a reestructurar el sitio para
  consumir su API, ata a Aquaswim a un servicio externo y, a futuro, tiene costo
  mensual.

El panel va en `/admin` y no en un subdominio. La privacidad la da el inicio de
sesión, no la dirección. `/admin` no requiere cambios de DNS y un subdominio
puede agregarse después sin rehacer nada.

## Diseño

### 1. Modelo de contenido

`content/site.json` es la única fuente de verdad del contenido. `index.html`
queda como plantilla: `<head>` con marcadores para SEO, el sprite de íconos y
los scripts.

```jsonc
{
  "settings": {
    "seo": { "title": "", "description": "", "ogTitle": "", "ogDescription": "", "ogImage": "", "ogImageAlt": "" },
    "contact": { "whatsappPhone": "573022808709", "whatsappMessage": "", "phoneDisplay": "+57 302 280 8709" },
    "social": { "facebook": "", "instagram": "", "youtube": "" },
    "nav": { "ctaLabel": "Inscríbete ahora" },
    "footer": { "tagline": "Formación acuática con propósito." }
  },
  "sections": [
    { "type": "hero", "visible": true, "nav": { "label": "Inicio", "main": true, "footer": false }, "eyebrow": "", "titleLine1": "", "titleLine2": "", "lead": "", "image": "", "primaryCta": {}, "secondaryCta": {} },
    { "type": "stats", "visible": true, "items": [{ "icon": "people", "prefix": "+", "value": "15", "label": "" }] },
    { "type": "programs", "visible": true, "nav": {}, "eyebrow": "", "title": "", "titleAccent": "", "titleBreak": false, "intro": "",
      "items": [{ "name": "", "tagline": "", "description": "", "image": "", "imageAlt": "", "icon": "kids", "formUrl": "", "actionLabel": "" }] }
    // institutional, method, team, reels, resources, location, signup
  ]
}
```

Tipos de sección, uno por cada bloque actual del sitio:

| Tipo | Campos editables principales | Listas |
|---|---|---|
| `hero` | antetítulo, título en dos líneas, entrada, imagen de fondo, dos botones | — |
| `stats` | — | cifras (ícono, valor numérico o texto, prefijo, etiqueta) |
| `programs` | encabezado | programas (nombre, antetítulo, descripción, imagen, alt, ícono, enlace al formulario, texto del botón) |
| `institutional` | encabezado, introducción, misión, visión, objetivo general | valores, objetivos específicos, reconocimientos |
| `method` | título, texto, imagen de fondo, enlace | principios |
| `team` | título, subtítulo, cita, imagen, alt | compromisos |
| `reels` | encabezado, enlace "Ver todo" | reels (código, antetítulo, título, miniatura, alt) |
| `resources` | encabezado | enlaces (antetítulo, texto, URL) |
| `location` | ciudad, dirección, enlace de Maps, búsqueda del mapa embebido, foto | — |
| `signup` | encabezado, textos del formulario | — (el selector sale de `programs`) |

Reglas:

- **Orden**: `hero` es siempre la primera sección y no se puede ocultar. El
  pie de página siempre va al final y no figura en `sections`. Las demás
  secciones se reordenan y ocultan con `visible`.
- **Listas**: todos los elementos de las listas se pueden agregar, quitar y
  reordenar. Cada lista tiene un mínimo y un máximo definidos en el esquema,
  por ejemplo de 1 a 8 programas.
- **Datos derivados, nunca duplicados**:
  - El selector del formulario de inscripción y el `OfferCatalog` del JSON-LD
    se arman con `programs.items`.
  - Los cuatro enlaces de WhatsApp (formulario, pie, botón flotante y JSON-LD)
    salen de `settings.contact`.
  - `sameAs` del JSON-LD sale de `settings.social`.
  - Cada sección con `id` lleva `nav: { label, main, footer }`. El menú
    principal y la navegación del pie listan las secciones visibles con
    `main` o `footer` en `true`, en el orden de `sections`. Por eso se pierde
    el enlace "Valores" del pie actual, que apunta a un subtítulo dentro de
    "Quiénes somos" y duplica ese enlace.
- **Texto plano**: ningún campo admite HTML. El render escapa todo el texto.
  Un salto de línea en un campo de texto se convierte en `<br />`. Los títulos
  con acento de color se separan en `title` y `titleAccent`.
- **Íconos**: se eligen de una lista fija tomada del sprite actual
  (`kids`, `swim`, `artistic`, `strength`, `rehab` para programas; `people`,
  `waves`, `medal`, `pin` para cifras).
- **Imágenes**: se guardan como rutas. Las actuales se mueven de `assets/` a
  `public/media/` (`/media/...`), porque así se sirven sin hash y la vista
  previa del panel puede usarlas por su ruta. Las nuevas van en
  `/uploads/<hash>.webp`.
- **Ids de sección**: son fijos por tipo (`programas`, `sede`, etc.), viven
  en el esquema y no se guardan en el JSON.
- **Listas atadas al diseño**: algunas tienen tamaño fijo porque el diseño
  depende de esa cantidad: cifras 4, misión y visión 2, reconocimientos 3,
  principios 4. Los programas van de 3 a 6 (la grilla se adapta a la
  cantidad) y los reels de 3 a 6. Los fondos que hoy fija el CSS (la
  portada y la metodología usan `method.webp` en `motion.css` y en
  `styles.css`) pasan a una propiedad personalizada en línea
  (`style="--hero-image: url(...)"`), y el CSS usa `var(--hero-image)`.

### 2. Render

`src/render/` contiene una función pura por tipo de sección
(`renderHero(section, ctx) → string`) y `renderPage(content) → { head, body }`.
No accede al DOM ni a Node, así que el mismo código corre en el build y en el
navegador.

- **Build**: un plugin de Vite (`transformIndexHtml`) lee `content/site.json`,
  llama a `renderPage` e inyecta el resultado en `index.html`. El sitio público
  sigue siendo HTML estático: mismo SEO, mismo peso, mismos `script.js`,
  `motion.js` y `reels.js`. El plugin también actualiza `lastmod` en
  `sitemap.xml` con la fecha del build.
- **Vista previa**: `admin/preview.html` carga los estilos del sitio y
  `renderPage`. Recibe el borrador por `postMessage` (solo desde el mismo
  origen), reemplaza el contenido de `<main>`, el encabezado y el pie, y
  conserva el scroll. Usa una debounce de unos 150 ms. En la vista previa
  todos los `.reveal` se muestran visibles y no se cargan `motion.js` ni los
  embeds de Instagram. Cada sección lleva `data-section-index`, y al hacer
  clic sobre ella el panel abre su formulario.
- **Esquema**: `src/content/schema.js` describe tipos, campos, mínimos,
  máximos y longitudes. Lo usan el panel (para generar formularios y validar)
  y el servidor (para validar antes de publicar).

Migración: se extrae el contenido actual de `index.html` a
`content/site.json`. La migración se da por buena cuando la página compilada
es visualmente idéntica a la actual en escritorio y en celular.

### 3. Panel (`/admin`)

Segunda entrada de Vite (`admin/index.html`) con Preact. Ese código no se
carga en el sitio público.

**Distribución en escritorio**: tres columnas.

1. **Lista de secciones**: se reordenan arrastrando y tienen un ícono de ojo
   para mostrar u ocultar. Abajo van los ajustes generales: SEO, contacto,
   redes, menú y pie.
2. **Formulario de la sección seleccionada**: se genera desde el esquema. Las
   listas se ven como tarjetas plegables con agregar, eliminar, subir y bajar.
3. **Vista previa en iframe**: con un selector entre escritorio (1280 px) y
   celular (390 px).

**En celular**: el formulario y la vista previa son dos pestañas.

**Barra superior**: estado ("Todo publicado" o "N cambios sin publicar"),
"Descartar cambios", "Historial", "Publicar" y el menú del usuario. En el menú
están "Cambiar contraseña" y, para el administrador, "Usuarios".

**Borrador**:

- Se guarda solo en el navegador: el JSON en `localStorage` y las imágenes
  pendientes en IndexedDB.
- Recuerda la versión de partida, `baseCommit`.
- Sobrevive a cerrar la pestaña.
- "Descartar cambios" vuelve a la versión publicada.

**Imágenes**:

- Se seleccionan desde el formulario. El navegador las redimensiona a un lado
  máximo de 2000 px y las convierte a WebP (calidad 0,82) antes de guardarlas
  en IndexedDB.
- La vista previa las muestra con un `blob:` URL.
- El texto alternativo es obligatorio.

**Validación**: corre en cada cambio con el esquema. Revisa campos
obligatorios, formato de URL, longitudes (por ejemplo, la descripción SEO
entre 70 y 160 caracteres, como advertencia) y alt de imágenes. Los errores
aparecen junto al campo y en la lista de secciones. "Publicar" queda
deshabilitado mientras haya errores. Las advertencias no bloquean.

**Idioma**: toda la interfaz está en español, en lenguaje no técnico.

### 4. Usuarios y seguridad

El repositorio `GiorgioAwad/Aquaswim` es público. Por eso, nada sensible vive
en él.

**Almacenamiento**: Upstash Redis, conectado desde el Marketplace de Vercel
(plan gratuito). Guarda:

- `user:<username>`: nombre, rol, hash de contraseña,
  `mustChangePassword`, fecha de creación.
- `session:<hash del token>`: usuario, con TTL. Se guarda el sha256 del
  token, no el token.
- `upload:<sha del blob>`: ruta de una imagen subida, por 24 horas. Publicar
  solo acepta imágenes anotadas así.
- `ratelimit:*`: contadores de intentos fallidos.
- `publishes:<rama>`: lista con autor, fecha, commit y resumen de esa rama
  (Producción y Preview comparten la base Upstash, así que cada rama lleva su
  propio historial).

**Roles**:

- `admin`: gestiona usuarios (crear, eliminar y restablecer contraseña),
  edita y publica.
- `editor`: edita y publica.
- El primer administrador se crea con un script (`npm run admin:create`) que
  usa las credenciales de Redis del entorno.

**Contraseñas**:

- Mínimo 10 caracteres.
- Se cifran con `scrypt` de `node:crypto`, con sal aleatoria por usuario. La
  comparación es en tiempo constante.
- Las cuentas nuevas y las restablecidas reciben una contraseña temporal y
  deben cambiarla en el primer inicio de sesión.
- No hay recuperación por correo: la contraseña la restablece el
  administrador.

**Sesiones**:

- Token aleatorio de 32 bytes en Redis, con vencimiento a las 12 horas sin
  uso.
- La cookie `aq_session` es `HttpOnly`, `Secure` y `SameSite=Strict`, con
  `Path=/`.
- Eliminar un usuario borra sus sesiones.
- Cerrar sesión borra el token.

**Protecciones**:

- Las peticiones que modifican algo (`POST`, `PUT`, `DELETE`) exigen una
  cabecera `Origin` igual al dominio del sitio.
- Tras 5 intentos fallidos en 15 minutos se bloquea el inicio de sesión para
  ese usuario y para esa IP. El mensaje de error no revela si el usuario
  existe.
- `/admin` y `/api` responden con `X-Robots-Tag: noindex, nofollow` y una CSP
  estricta: solo el mismo origen, `blob:` y `data:` para imágenes, y
  `frame-ancestors 'self'`.
- El servidor vuelve a validar todo el contenido con el esquema y lo renderiza
  en seco antes de publicar.
- Las imágenes deben pesar como máximo 2 MB después de convertirse. Su tipo
  real (WebP, JPEG o PNG) se comprueba por los bytes iniciales. El nombre lo
  pone el servidor con el hash del contenido.

**GitHub**:

- Token *fine-grained* limitado a este repositorio, con permiso
  `Contents: read and write`, `Commit statuses: read` y `Deployments: read`.
  Vercel reporta el resultado de cada despliegue en GitHub, como estado del
  commit y como deployment.
- Se guarda en la variable de entorno `GITHUB_TOKEN` de Vercel y nunca llega
  al navegador.
- Los commits los firma un autor genérico, "Panel Aquaswim", y el mensaje
  incluye solo el resumen de secciones cambiadas. El nombre de quien publicó
  queda en Redis, no en el repo público.

### 5. API (una función de Vercel en `api/index.js`)

Vercel recomienda una sola función para rutas relacionadas. `vercel.json`
reescribe `/api/<ruta>` y `/api/<ruta>/<id>` hacia `api/index.js`, y
`server/app.js` enruta por ruta y método. El código compartido vive en
`server/`, fuera de `api/`.

| Ruta | Método | Rol | Qué hace |
|---|---|---|---|
| `/api/session` | `POST` / `GET` / `DELETE` | — / sesión / sesión | Inicia sesión, devuelve el usuario actual, cierra sesión |
| `/api/password` | `POST` | sesión | Cambia la propia contraseña (pide la actual) |
| `/api/users` | `GET` / `POST` | admin | Lista y crea usuarios |
| `/api/users/[username]` | `DELETE` / `POST` | admin | Elimina, restablece contraseña |
| `/api/content` | `GET` | sesión | Devuelve el `site.json` y el commit actuales de la rama de contenido |
| `/api/images` | `POST` | sesión | Valida una imagen y crea un blob en GitHub; devuelve `{ path, sha }` |
| `/api/publish` | `POST` | sesión | Publica (ver sección 6) |
| `/api/publish/[sha]` | `GET` | sesión | Estado del despliegue de ese commit |
| `/api/history` | `GET` | sesión | Últimas 50 publicaciones |
| `/api/history/[sha]` | `GET` | sesión | `site.json` de esa publicación |

Variables de entorno:

- `GITHUB_TOKEN`
- `GITHUB_REPO` (`GiorgioAwad/Aquaswim`)
- `CONTENT_BRANCH` (`main` en producción; obligatoria, para no publicar en `main` por descuido)
- `SITE_ORIGIN`
- las de Upstash, que agrega el Marketplace

### 6. Publicación

1. El panel sube cada imagen pendiente a `/api/images`, una petición por
   imagen, para no pasar el límite de 4,5 MB del cuerpo de las funciones de
   Vercel. Recibe `{ path, sha }` de cada una.
2. El panel envía `/api/publish` con `{ content, baseCommit, images }`.
3. El servidor:
   1. Valida `content` con el esquema y ejecuta `renderPage(content)`. Si algo
      falla, responde 422 con los errores.
   2. Lee la cabeza de `CONTENT_BRANCH`. Si no es `baseCommit`:
      - Si el `site.json` de la cabeza es igual a `content`, responde
        `alreadyPublished`. Es el caso en que se perdió la respuesta de un
        intento anterior.
      - Si no, lee el `site.json` de `baseCommit`. Responde 409 (conflicto)
        solo si ese archivo cambió entre `baseCommit` y la cabeza (o
        `baseCommit` no existe o no lo tiene). Si la rama avanzó pero
        `site.json` es el mismo, publica sobre la nueva cabeza.
   3. Con la API Git Data crea un árbol sobre la cabeza con
      `content/site.json` y cada imagen en `public/uploads/`, luego el commit,
      y actualiza la rama sin forzar. Si la actualización falla porque la rama
      avanzó, responde 409.
   4. Registra la publicación en Redis con autor, fecha, commit y resumen. El
      resumen son los nombres de las secciones cuyo JSON cambió.
4. Vercel despliega por el push, como hoy.
5. El panel consulta `/api/publish/[sha]` cada 5 segundos, durante un máximo
   de 5 minutos. Ese endpoint lee los estados que Vercel reporta sobre el
   commit en GitHub. El panel muestra "Publicando…", luego "Publicado" con un
   enlace al sitio o "La publicación falló".
6. En cuanto `/api/publish` responde `published`, `alreadyPublished` o
   `unchanged`, el panel toma `commit` de la respuesta como nuevo
   `baseCommit`. Limpiar el borrador y el IndexedDB sigue esperando a que el
   despliegue llegue a `ready`. Así, "corregir y reintentar" tras un
   despliegue fallido no da 409.

**Si falla la compilación**, Vercel mantiene en línea la versión anterior, así
que el sitio no se cae. El borrador sigue intacto para corregir y reintentar.

**Historial**: "Restaurar" carga el `site.json` de esa publicación como
borrador. No publica nada hasta que el usuario pulse "Publicar".

#### Contrato de la API para el panel

- `/api/publish` devuelve `{ status: 'published', commit, summary }`,
  `{ status: 'alreadyPublished', commit }` o `{ status: 'unchanged', commit }`
  (los dos últimos sin `summary`). El panel consulta `/api/publish/<commit>`
  en los tres casos.
- Los errores tienen la forma `{ error, code?, errors? }`, con `error` en
  español listo para mostrar. Códigos existentes: `unauthenticated` (401),
  `mustChangePassword` y `forbidden` y `badOrigin` (403), `invalidCredentials`
  (401), `wrongPassword` (400), `weakPassword` (422), `rateLimited` (429),
  `conflict` (409, al publicar), `unavailable` (503, GitHub o Redis caídos),
  `internal` (500) y `notConfigured` (500, faltan variables de entorno). Otros
  4xx no llevan `code` (400, 404, 405, 409 de usuario repetido, 413, 415,
  422 de usuario o contenido): el panel decide por el estado HTTP.
- Los 422 de `/api/publish` traen `errors: [{ path, message }]`. Los `path`
  tienen la forma `sections.N.campo.M.image` (índice de sección, campo, índice
  de elemento de lista y subcampo). El error del render de prueba tiene
  `path: ''`.
- Cualquier respuesta que no sea JSON (504 o 413 de Vercel, la página de
  protección de despliegues) se muestra como el mensaje genérico "No se pudo
  publicar, inténtalo en unos minutos".
- `GET /api/content` devuelve el `site.json` tal como está en el repositorio,
  sin normalizar. El panel aplica `normalizeContent` a ambos lados antes de
  contar cambios.
- Desarrollo local: la cookie es `Secure`. Los navegadores la aceptan en
  `http://localhost`, pero no desde un teléfono por la IP de la red local. El
  middleware de Vite tendrá que construir un `Request` web a partir del `req`
  de Node para llamar a `createApp`.

### 7. Manejo de errores

| Situación | Comportamiento |
|---|---|
| Sesión vencida mientras se edita | El borrador sigue a salvo. Al publicar, el panel pide iniciar sesión otra vez y luego reintenta |
| Conflicto (409) | Aviso: "Alguien publicó cambios mientras editabas". Opciones: descargar el borrador como archivo, o descartarlo y cargar la versión nueva |
| Contenido inválido (422) | Lleva al primer campo con error |
| GitHub o Redis caídos | Mensaje: "No se pudo publicar, inténtalo en unos minutos". El borrador se conserva |
| Imagen inválida o muy pesada | Error en el campo de la imagen, antes de agregarla al borrador |
| Despliegue fallido | Aviso con el enlace al historial. La web anterior sigue en línea |

### 8. Pruebas

- **Unitarias** (`node:test`):
  - render de cada tipo de sección, incluido el escape de HTML y los saltos de
    línea;
  - datos derivados (selector, JSON-LD, menú);
  - validación del esquema;
  - hash y verificación de contraseñas, sesiones y bloqueo por intentos, con un
    Redis falso en memoria;
  - publicación con un cliente de GitHub falso: éxito, conflicto,
    `alreadyPublished` y rama que avanza durante el commit.
- **Regresión visual**: capturas de la página compilada desde el JSON,
  comparadas con las de la versión actual en 1440 px y 390 px, con
  `playwright-core`.
- **De punta a punta** (`playwright-core` contra `vite` con API simulada):
  1. iniciar sesión;
  2. cambiar el título de la portada y verlo en la vista previa;
  3. ocultar una sección y comprobar que sale del menú;
  4. agregar un programa con imagen;
  5. publicar contra el GitHub falso.
- **Antes de entregar**: un despliegue de vista previa de Vercel con
  `CONTENT_BRANCH=panel-pruebas`, para probar el flujo completo sin tocar la
  web real.

### 9. Estructura de archivos nueva

```text
content/site.json          contenido del sitio
src/content/schema.js      esquema compartido (panel y servidor)
src/content/changes.js     resumen de cambios (panel y servidor)
src/render/                renderPage y una función por sección
vite-plugin-content.js     inyecta el render en index.html y actualiza el sitemap
admin/index.html           entrada del panel
admin/preview.html         página de vista previa
admin/src/                 app Preact del panel y script de la vista previa
vite-plugin-panel-dev.js   API del panel en memoria para npm run dev
api/index.js               función única de Vercel
server/                    auth, sesiones, redis, github, publicación
scripts/create-admin.mjs   crea el primer administrador
public/uploads/            imágenes subidas desde el panel
```

`vercel.json` agrega las cabeceras `X-Robots-Tag` y CSP para `/admin` y
`/api`. El README documenta el panel, las variables de entorno y cómo crear
usuarios.
