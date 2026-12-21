# Todo son piezas: cada sección es una lista ordenada de piezas movibles

Pedido del usuario (2026-12-21): «que TODO sea movible y editable». Se mantiene la ubicación guiada (sin coordenadas libres) y el estilo por cajita de docs/superpowers/specs/2026-12-20-cajitas-design.md (`style`, `layout` y `src/content/block-style.js` se reutilizan).

**Regla de oro:** con el contenido actual sin tocar, la web publicada se ve **igual** que antes. Se comprueba con `scripts/visual-diff.mjs`, comparando contra la línea base `tests/visual/pre-piezas`.

## Modelo

Cada sección tiene `pieces`, un arreglo ordenado. Hay dos tipos de pieza:

```js
{ ref: 'title', style?, layout? }                     // pieza de plantilla: dibuja contenido de esta sección
{ text: 'Hola **mundo**', role?: 'paragraph'|'heading'|'subheading', style?, layout? }   // texto libre
{ image, imageAlt, style?, layout? }                   // imagen libre
```

- Los campos de contenido siguen donde están (`section.eyebrow`, `section.items`, etc.), así que los formularios, la validación por campo, «Mover o copiar», las imágenes y la publicación siguen sirviendo. Una pieza `ref` solo decide **si** se dibuja esa parte, **dónde** va y **con qué estilo**.
- **Migración** (en `normalizeContent`, idempotente): si una sección no tiene `pieces`, se crea con las piezas por defecto de su tipo, en orden. Los antiguos `blocks` pasan a piezas libres, al inicio si `blocksAt === 'start'` y al final si no. Después se borran `blocks` y `blocksAt`. El contenido guardado en content/ también se migra (o se deja que la normalización lo haga al leerlo; elige una opción y dilo).
- **Quitar una pieza de plantilla:** sale de `pieces`. Sus campos dejan de ser obligatorios y se conservan, para poder volver a ponerla con «Agregar pieza».
- Cada `ref` aparece como máximo una vez por sección. Un `ref` desconocido para el tipo de sección es un error de validación.
- **Mover entre secciones:**
  - Las piezas libres se mueven tal cual.
  - Una pieza de plantilla de **texto** (antetítulo, título, texto o párrafo) se convierte en texto libre en el destino. Conserva su `style` y toma un `role`: `heading` si era título y `paragraph` si no. En el origen sale de `pieces`.
  - Los **componentes** (botones, cifras, tarjetas, carrusel, mapa, formulario, listas…) solo se reordenan dentro de su sección.
- `layout` y `style` funcionan igual en todas las piezas. En las de plantilla, el estilo se aplica a su texto principal (fuente, tamaño, color, alineación, etc.). Un color explícito también pisa el color del acento; sin color, el acento conserva el suyo.

## Registro de piezas: `src/content/pieces.js` (fase 1)

```js
export const PIECES = {
  hero: [
    { id: 'eyebrow', label: 'Antetítulo', kind: 'text', fields: ['eyebrow'] },
    { id: 'title', label: 'Título', kind: 'text', heading: true, fields: ['titleLine1', 'titleLine2'] },
    ...
  ],
  ...                                        // las 10 secciones y las personalizadas ('custom')
};
export function piecesFor(type)              // definiciones del tipo (custom incluido)
export function defaultPieces(type)          // [{ ref }...], en el orden actual de la web
export function sectionPieces(section)       // section.pieces, o las de por defecto + bloques migrados
export function pieceFields(type, ref)       // campos de esa pieza
export function sectionOnlyFields(type)      // campos que no son de ninguna pieza (nav, imagen de fondo de la portada…), para «Ajustes de la sección»
```

`kind`: `'text'` (puede salir de su sección), `'image'` (igual, pasa a imagen libre) o `'component'` (solo se reordena). Las etiquetas van en español y son claras para quien edita.

## Render

- `src/render/pieces.js` (fase 1): `renderPieces(section, renderers, ctx)` recorre `sectionPieces(section)`. Para cada `ref` llama a `renderers[ref](section, ctx)` y para cada pieza libre llama al render de piezas libres; si una pieza libre tiene `role: 'heading'` se imprime como `<h2>`. Cada pieza va dentro de `<div class="piece piece-<ref|text|image> [w-… v-…]" style="…">`, con la misma cuadrícula de 6 columnas y las mismas clases que ya usan las cajitas (`styles.css`). Sin estilo ni ancho, la pieza no añade nada visible.
- Cada `src/render/sections/<tipo>.js` se divide en el envoltorio de la sección (fondo, `<section>`, contenedor, anclas, efectos) y un mapa `renderers` con una función por pieza. Hay que reproducir el diseño actual. Las cuadrículas internas (por ejemplo, el título a la izquierda y la introducción a la derecha en Institucional) se rehacen con el `layout` por defecto de cada pieza en `PIECES` (`defaultLayout`) y con CSS en `styles.css`. **No** se cambian ids, anclas ni `aria-*` que usan el menú, motion.js o las pruebas.
- `src/render/sections/blocks.js` y `blocksAt` desaparecen del render (las piezas libres los sustituyen).

## Panel (fase 2, agente de panel)

- En el formulario de una sección van primero **«Ajustes de la sección»** (`sectionOnlyFields`) y luego la **lista de piezas** (`PieceList.jsx`, sustituye a `SectionBlocks.jsx`). Cada pieza es una tarjeta con:
  - asa para arrastrar y botones para subir y bajar;
  - nombre (la `label`, o «Texto» o «Imagen» con un extracto);
  - «Mover a otra sección», solo en las piezas `text`, `image` y libres;
  - eliminar, con confirmación;
  - «Estilo» (reutiliza `BlockStyle.jsx`);
  - al desplegarla, sus campos (`pieceFields`, con `Fields` de fields.jsx). En las libres, el editor de texto rico y un selector de tipo de texto (párrafo, título o subtítulo).
- Arriba de la lista va **«Agregar pieza»**: texto, imagen o una pieza de plantilla que se había quitado.
- Un clic en la vista previa sobre una pieza abre su tarjeta: el iframe marca cada `.piece` con `data-piece-index`; adapta preview.js y protocol.js.
- `change-details.js` informa de «Orden de las piezas», «Se quitó: Título», «Estilo de: Título», etc.
- Se retiran «Convertir en cajita» y el botón ⇄ campo a campo de las piezas de plantilla. Mover se hace con la pieza entera. «Mover o copiar» se queda solo para las piezas libres, con destino a otra sección.

## Pruebas

- Fase 1: pruebas unitarias del registro (cada tipo tiene piezas y sus campos existen en el esquema), de la migración (idempotente; los bloques van al inicio o al final), de la validación (refs duplicados o desconocidos; los campos de una pieza quitada dejan de ser obligatorios) y de `renderPieces`. Además, línea base visual y comparación de la portada.
- Fase 2, secciones: las pruebas existentes de `tests/render` y `tests/content` siguen en verde (se ajustan solo si cambia el marcado de forma justificada), y `visual-diff compare` de sus secciones contra `pre-piezas` queda en verde.
- Fase 2, panel: e2e nuevo `tests/e2e/piezas.e2e.js` que, en la portada, arrastra el título debajo del texto, le cambia el color, quita el antetítulo y lo vuelve a agregar, mueve el título a Metodología (pasa a texto libre), recarga y publica en local. Las e2e viejas se adaptan al panel nuevo sin perder cobertura.
