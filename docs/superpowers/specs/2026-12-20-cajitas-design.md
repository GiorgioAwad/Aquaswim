# Cajitas de texto e imagen con estilo y ubicación guiada

Decisiones del usuario (2026-12-20): ubicación **guiada** (sin posición libre x/y), estilos con **libertad total** (cualquier color, cualquier fuente de Google Fonts, tamaños en px), estilo **por cajita** y solo **negrita por palabra** dentro del texto. Todo cambio se ve al instante en la vista previa.

Se amplían los bloques que ya existen (`sections[i].blocks`, `BLOCKS` en `src/content/schema.js`). Una cajita = un bloque.

## Datos

```js
// sección
{ type, ..., blocks: [...], blocksAt: 'end' }        // 'start' | 'end'; ausente = 'end'

// bloque de texto
{ text: 'Hola **mundo**',                              // ** marca negrita; sin otro formato
  layout: { width: 'full', valign: 'start' },          // opcional
  style: {                                             // opcional; cada clave opcional
    font: 'Manrope',          // familia exacta de GOOGLE_FONTS
    size: 18,                 // px, entero 10–120
    weight: 400,              // 100..900 de 100 en 100, debe existir para esa fuente
    color: '#123247',         // /^#[0-9a-f]{6}$/i
    background: '#ffffff',    // igual; ausente = transparente
    align: 'left',            // left | center | right | justify
    lineHeight: 1.5,          // 0.8–3, un decimal
    letterSpacing: 0,         // em, -0.1–0.5, dos decimales
    uppercase: false,
    padding: 0,               // px, entero 0–80
    radius: 0                 // px, entero 0–60
  } }

// bloque de imagen
{ image, imageAlt, layout: {...}, style: { radius: 12, fit: 'contain' } }  // fit: contain | cover
```

`layout.width`: `'1/3' | '1/2' | '2/3' | 'full'` (ausente = `full`). `layout.valign`: `'start' | 'center' | 'end'` (ausente = `start`). Sin `style`/`layout` la cajita se ve igual que hoy. Una clave desconocida, o un valor fuera de rango, es un **error de validación** con ruta (`sections.3.blocks.1.style.size`). El servidor ya valida con `validateContent`, así que basta con validarlo ahí.

## Módulos compartidos (los crea la parte A; la parte B los importa)

- `src/content/google-fonts.js`: `export const GOOGLE_FONTS = { 'Abel': [400], 'Manrope': [200,300,...,800], ... }`. Se genera a partir de `https://fonts.google.com/metadata/fonts` (quitar el prefijo `)]}'`), con solo pesos normales (no cursiva). Se ordena por nombre. Hay un script `scripts/update-google-fonts.mjs` para regenerarlo.
- `src/content/block-style.js` exporta:
  - `WIDTHS`, `VALIGNS`, `ALIGNS`, `FITS` y `LIMITS` (los rangos de arriba). `TEXT_DEFAULTS` son los valores que se ven sin estilo y el panel los usa como valores iniciales: fuente `DM Sans`, 400, color del texto del sitio, etc.
  - `validateBlockExtras(block, kind, path, report)`, que usa `validateContent` para `style` y `layout`.
  - `blockInlineStyle(block, kind)`, que devuelve el texto CSS para `style="..."`. Solo emite valores ya validados y escapados.
  - `usedFonts(content)` → `Map<family, Set<weight>>`. Recorre las secciones visibles y sus bloques de texto, e incluye siempre el peso 700 si el texto tiene `**`.
  - `googleFontsHref(content)` → URL `https://fonts.googleapis.com/css2?family=...&display=swap`, o `''`. Excluye `DM Sans` y `Manrope`, que la página ya carga.
- `src/render/escape.js` (o junto a `paragraphs`): `richParagraphs(text)` escapa primero y luego convierte `**x**` en `<strong>x</strong>`. Un `**` sin cierre queda literal.

## Render público (parte A)

`renderBlocks(blocks, placement)`: es un contenedor `.section-blocks` con una cuadrícula de 6 columnas en pantallas ≥ 760 px (1/3 = 2, 1/2 = 3, 2/3 = 4, full = 6) y `align-self` según `valign`. En el celular, todo ocupa el ancho completo y se apila en orden. Si `blocksAt === 'start'`, los bloques se imprimen antes de la sección; si no, después (como hoy). El `<head>` de la página publicada lleva el `<link>` de `googleFontsHref` solo si hay fuentes extra. Los estilos CSS van en `styles.css`.

## Panel (parte B)

- En `SectionBlocks.jsx`, cada cajita es una tarjeta **arrastrable** para reordenarla (HTML5 drag and drop, como `SectionList`), y conserva subir, bajar y eliminar. Arriba de la lista hay un selector «Ubicación de las cajitas: al inicio | al final de la sección».
- El texto se edita en un `contenteditable` que solo admite texto y negrita. Tiene un botón **B** y Ctrl+B. Al pegar entra solo el texto plano. Se guarda en formato `**`: `<strong>` ↔ `**`, saltos de línea ↔ `\n`.
- En el panel «Estilo», debajo de cada cajita:
  - **Fuente:** buscador con autocompletado sobre `GOOGLE_FONTS`. Al pasar sobre una fuente se carga para verla.
  - **Peso:** solo los pesos de esa fuente.
  - **Tamaño, interlineado, espaciado, relleno y borde redondeado:** números con deslizador.
  - **Color y fondo:** `<input type=color>` más campo hex; el fondo con «Sin fondo».
  - **Alineación:** 4 botones. **Mayúsculas:** casilla.
  - **Ancho:** 4 botones. **Alineación vertical:** 3 botones.
  - **Restablecer estilo.**
  - En la cajita de imagen: borde redondeado y ajuste (contener o recortar), además del ancho y la alineación vertical.
- La vista previa ya se renderiza en vivo con `renderPage`. Además, el iframe inserta o actualiza el `<link>` de `googleFontsHref(draft)`.
- El resumen de cambios (`change-details.js`) nombra «estilo de la cajita N» y «ubicación de las cajitas».

## Pruebas

- A: pruebas unitarias de validación (cada límite y cada clave desconocida), de `richParagraphs` (escape y negritas sin cierre), de `usedFonts` y `googleFontsHref`, del render de la cuadrícula y de `blocksAt`, y de que los bloques sin estilo se ven igual que hoy.
- B: e2e que crea una cajita, la pone en negrita, cambia la fuente, el color, el tamaño y el ancho a 1/2, y la arrastra. Comprueba cada cambio en el iframe de la vista previa (estilo calculado), que sobrevive a una recarga y que se publica en local.
