# Aquaswim Landing

Landing responsive de Corporación Deportiva Aquaswim, construida con HTML, CSS y JavaScript y preparada para desplegarse como sitio estático.

## Desarrollo local

```bash
npm install
npm run dev
```

## Producción

```bash
npm run build
npm run preview
```

## Despliegue

El sitio está publicado en Vercel (cuenta Awad, proyecto `aquaswim`) en
https://www.corporacionaquaswim.com. Cada push a `main` en
`GiorgioAwad/Aquaswim` publica una nueva versión de producción.

- **DNS** (Squarespace Domains): registros `A` para `@` y `www` hacia
  `76.76.21.21`. Los registros MX, SPF, DMARC y DKIM son del correo de Google
  Workspace y no deben modificarse. Vercel marca "DNS Change Recommended"
  porque hoy sugiere `216.198.79.1` y un `CNAME` para `www`; es opcional, la
  IP actual sigue funcionando.
- **`vercel.json`**: redirige el dominio sin `www` a `www` y las rutas antiguas
  del sitio de Google Sites (`/inicio`, `/quiénes-somos`, `/servicios/...`,
  `/inscripciones`, `/pagos`, `/dian`, `/blog`, `/ranking`) a la nueva página.
- **SEO**: los metadatos y los datos estructurados (JSON-LD `SportsClub`) salen
  de `content/site.json` (`settings.seo` y `settings.organization`) y el plugin
  los inyecta en `index.html`. `robots.txt`, `sitemap.xml`, la imagen para
  redes y el logo están en `public/`. El `lastmod` del sitemap se actualiza
  solo en cada build.

## Estructura

| Archivo | Responsabilidad |
|---|---|
| `content/site.json` | Todo el contenido: textos, imágenes, programas, reels, enlaces y orden de secciones |
| `src/content/schema.js` | Qué campos tiene cada sección y cómo se validan |
| `src/render/` | Convierte el contenido en el HTML de la página |
| `vite-plugin-content.js` | Inyecta ese HTML en `index.html` al compilar y en desarrollo |
| `api/index.js` | Única función de Vercel: la API del panel |
| `server/` | Código de la API: sesiones, usuarios, Redis, GitHub y publicación |
| `admin/` | El panel (`/admin`, con Preact) y su página de vista previa |
| `src/content/changes.js` | Qué secciones cambiaron entre dos versiones del contenido |
| `vite-plugin-panel-dev.js` | En `npm run dev`, la API del panel sobre Redis y GitHub en memoria |
| `styles.css` | Layout, color, tipografía y componentes |
| `motion.css` | Sistema de movimiento: reveal, hover en plano, cáusticas y burbujas |
| `script.js` | Navegación, contadores, formulario |
| `motion.js` | Bucle rAF único, parallax y orquestación del reveal |
| `reels.js` | Galería de Instagram: apertura y cierre del video en modal |

`index.html` es una plantilla: el contenido visible no se edita ahí, sino en
`content/site.json`. Si el contenido no cumple el esquema, `npm run build`
falla y lista cada campo con problema. Las imágenes de contenido van en
`public/media/` y se referencian como `/media/<nombre>.webp`. Esas imágenes se
sirven sin hash y con caché de un día (`max-age=86400` en `vercel.json`): si
reemplazas una imagen con el mismo nombre, puede tardar hasta un día en
verse, así que dale un nombre nuevo a las imágenes nuevas.

`npm test` corre las pruebas del esquema y del render. `npm run
visual:capture -- <carpeta>` y `npm run visual:compare -- <antes> <después>`
comparan el sitio por secciones, píxel a píxel.

`motion.js` no conoce la lógica de `script.js`. Se comunica con `motion.css`
solo a través de custom properties (`--px`, `--py`, `--sy`, `--shift`,
`--progress`, `--delay`) y de la clase `is-visible`.

Las tarjetas no llevan JavaScript: su hover es CSS puro y se mueve en el plano:
elevación, zoom y un barrido de luz, sin rotación ni profundidad. El único
efecto que sigue al cursor es el parallax del héroe.

Los efectos de cursor solo se registran en dispositivos con puntero fino y
`prefers-reduced-motion: reduce` los desactiva por completo. El diseño del
sistema está en `docs/superpowers/specs/`.

## Panel de administración

En `/admin`, el personal de Aquaswim edita todo el contenido del sitio sin
tocar código. Puede cambiar textos, imágenes, programas, reels y enlaces,
reordenar u ocultar secciones y editar los ajustes generales. Mientras edita,
ve la web real en una vista previa en vivo, en escritorio y en celular.

- **Secciones.** Con «Agregar sección» crea un bloque con título, texto y
  foto opcional. Aparece al final. Usa «Ordenar» para moverlo y «Navegación»
  para enlazarlo en el menú o el pie de página. Solo se pueden eliminar
  las secciones personalizadas. Las originales se pueden ocultar, salvo la portada.
- **Revisión.** Pulsa el contador de cambios sin publicar para ver qué
  se modificó y volver al formulario correspondiente.
- **Textos e imágenes.** Abre una sección y usa «Agregar texto» o «Agregar
  imagen» para insertar bloques entre esa sección y la siguiente. Las flechas
  cambian el orden. Si ocultas o reordenas la sección, sus bloques la acompañan.
  Usa el botón de dos flechas «Mover o copiar» junto a un campo o bloque para
  enviarlo a otra sección. Puedes elegir una posición o un campo compatible.
  Si ese campo ya tiene contenido, «Intercambiar» conserva ambos valores.
  Revisa las descripciones de las fotos y completa los campos obligatorios
  antes de publicar.
- **Vista previa.** Selecciona una sección o una tarjeta para editarla.
  Los enlaces del menú abren su sección y los programas y reels abren su ficha.
  Cuando falta un campo, la vista previa puede mostrar un ejemplo temporal.
  El ejemplo no se guarda. Para publicar, completa los campos marcados.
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
no toca el repositorio real y todo se reinicia al detener el servidor.
`npm run dev` escucha en toda la red local (hace falta para probar desde un
teléfono), así que cualquiera en esa red puede ver el panel y sus usuarios de
prueba: úsalo solo en una red de confianza. Si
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

## API del panel

El panel de administración (`/admin`) usa una API propia en
`/api`. Es una sola función de Vercel (`api/index.js`); `vercel.json` le envía
todas las rutas de `/api` y `server/app.js` las reparte. Publicar desde el
panel hace un commit a GitHub con `content/site.json` y las imágenes nuevas
(en `public/uploads/`), y Vercel despliega como con cualquier push.

Variables de entorno en Vercel:

| Variable | Valor |
|---|---|
| `GITHUB_TOKEN` | Token *fine-grained* solo para `GiorgioAwad/Aquaswim`, con `Contents: read and write`, `Commit statuses: read` y `Deployments: read` |
| `GITHUB_REPO` | `GiorgioAwad/Aquaswim` |
| `CONTENT_BRANCH` | `main` en producción; `panel-pruebas` en las vistas previas. Es obligatoria |
| `SITE_ORIGIN` | `https://www.corporacionaquaswim.com` (opcional) |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Las agrega Upstash al conectarlo desde el Marketplace de Vercel (también sirven `KV_REST_API_URL` y `KV_REST_API_TOKEN`) |

Crear el primer administrador:

```bash
vercel env pull --environment=production .env.local
npm run admin:create -- giorgio "Giorgio Awad"
```

`.env.local` contiene `GITHUB_TOKEN` y las credenciales de Redis: bórralo
después de crear el administrador.

El script muestra una contraseña temporal, que se cambia en el primer inicio
de sesión. Los demás usuarios los crea un administrador desde el panel. Nada
de esto vive en el repositorio: usuarios, sesiones y el historial de
publicaciones están en Redis.

## Galería de videos

La sección `#videos` muestra reels elegidos a mano. El embed de Instagram se
carga solo cuando alguien abre un video, no al cargar la página.

En el panel, abre **Videos** y selecciona un reel o pulsa **Agregar reel**.
Pega el enlace de Instagram. El servidor intenta descargar la portada pública
y el navegador la recorta al centro en formato 9:16. Si la imagen no está
disponible o prefieres otra, sube un JPG, PNG o WebP. Puedes volver a importar
la portada con «Usar portada de Instagram». Revisa los textos, la descripción
accesible y el recorte antes de publicar.

La ruta autenticada `POST /api/reel-cover` recibe solo el código. La imagen se
guarda en el borrador y se publica como archivo local junto con las otras fotos.
La descarga requiere acceso a Instagram, incluso con el panel de prueba local.

Para cambiar un video directamente en el repositorio, edita su elemento en la sección `reels` de
`content/site.json`:

1. `code`: el código de la URL del reel.
   `instagram.com/reel/DbUTPzYRWLS/` → `DbUTPzYRWLS`.
2. `eyebrow` y `title`: antetítulo y título.
3. `image` e `imageAlt`: deja la portada en `assets/reel-N.png` (o `.jpg`) y
   ejecuta `npm run optimize:images`, que la recorta a 9:16 y genera
   `public/media/reel-N.webp`.

Las miniaturas actuales vienen de capturas de 388 px de ancho, así que se ven
algo blandas en pantallas de alta densidad y el recorte a 9:16 les quita un
tercio del ancho. Una captura del reel a pantalla completa (~1080 px, ya en
9:16) las mejora sin tocar código: basta reemplazar el .png y volver a
ejecutar `npm run optimize:images`.

## Antes de publicar

- Verificar periódicamente que los cinco formularios oficiales de Google y los enlaces de redes sociales continúen activos.
- Confirmar cifras, dirección, programas, textos institucionales y derechos de uso de marca.
- Agregar enlaces reales de redes sociales, políticas de privacidad y tratamiento de datos.
- Declarar en la política de privacidad que el embed de Instagram instala cookies de terceros al abrir un video.
- Verificar que los reels enlazados sigan públicos.
- Completar analítica, dominio y metadatos sociales definitivos.

Las fotografías de contenido están en `public/media/` (las fuentes originales pueden conservarse en `assets/`) y fueron generados específicamente para este prototipo.
