/*
  Esquema del contenido del sitio.

  Lo usan tres consumidores: el render (ids de sección), el panel (genera los
  formularios desde los campos) y el servidor (valida antes de publicar). Por
  eso no depende del DOM ni de Node.

  validateContent devuelve errores (bloquean la publicación) y advertencias
  (no bloquean). Cada problema lleva la ruta del campo con puntos, por ejemplo
  "sections.2.items.0.name", para que el panel lo señale junto al campo.
*/

import { validateBlockExtras } from './block-style.js';
import { MAX_PIECES, isFreePiece, freeKind, piecesFor, migrateBlocks } from './pieces.js';
import { REEL_CODE } from './reel.js';
import { PDF_PATH } from './pdf.js';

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
const image = (key, label, options = {}) => ({ key, type: 'image', label, required: true, ...options });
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

// Las secciones libres tienen un ancla estable aunque se cambie el título o el orden.
export const isCustom = (type) => typeof type === 'string' && /^extra-[a-f0-9]{12}$/.test(type);
const customFields = [
  text('title', 'Título'),
  textarea('body', 'Texto de la sección', { max: 2000 }),
  image('image', 'Foto (opcional)', { required: false }),
  text('imageAlt', 'Descripción de la foto', { required: false, max: 200 }),
  nav
];

// Bloques opcionales entre secciones. La presencia de la clave identifica
// el tipo incluso mientras el editor todavía no ha escrito o elegido nada.
export const BLOCKS = {
  ...list('blocks', 'Textos e imágenes', {
    min: 0, max: 30, itemLabel: 'text',
    fields: [
      textarea('text', 'Texto del bloque', { max: 4000, required: false }),
      image('image', 'Imagen del bloque', { required: false }),
      text('imageAlt', 'Descripción de la imagen', { max: 200, required: false })
    ]
  }),
  optional: true
};

export const blockKind = (block) => Object.hasOwn(block, 'text') ? 'text' : 'image';
const PDF_FIELDS = [
  { key: 'pdf', type: 'pdf', label: 'Archivo PDF', required: true },
  text('pdfLabel', 'Nombre del documento')
];

export function blockFields(block) {
  const kind = freeKind(block);
  if (kind === 'pdf') return PDF_FIELDS;
  return BLOCKS.fields
    .filter((field) => kind === 'text' ? field.key === 'text' : field.key !== 'text')
    .map((field) => ({ ...field, required: true }));
}

export function sectionDefinition(type) {
  const definition = isCustom(type) ? { label: 'Sección personalizada', id: type, fields: customFields }
    : typeof type === 'string' && Object.hasOwn(SECTION_TYPES, type) ? SECTION_TYPES[type] : undefined;
  return definition && { ...definition };
}

export const sectionLabel = (item) => isCustom(item.type)
  ? String(item.title ?? '').trim() || 'Nueva sección'
  : sectionDefinition(item.type)?.label ?? String(item.type);

/** Campos de las piezas de plantilla que se quitaron de la sección (se conservan, pero no son obligatorios). */
const removedFields = (item) => {
  if (!Array.isArray(item.pieces)) return new Set();
  const present = new Set(item.pieces.filter((piece) => isObject(piece) && typeof piece.ref === 'string').map((piece) => piece.ref));
  return new Set(piecesFor(item.type).filter((piece) => !present.has(piece.id)).flatMap((piece) => piece.fields));
};

export function sectionFields(item) {
  const removed = removedFields(item);
  const fields = sectionDefinition(item.type).fields.map((field) => (removed.has(field.key) ? { ...field, removed: true } : field));
  if (!isCustom(item.type)) return fields;
  const hasFree = Array.isArray(item.pieces) && item.pieces.some((piece) => isObject(piece) && isFreePiece(piece));
  return fields.map((field) => {
    if (field.key === 'body' && (item.image || hasFree)) return { ...field, required: false };
    if (field.key === 'imageAlt' && item.image) {
      return { ...field, required: true, requiredMessage: 'Describe la foto o quítala si solo quieres mostrar texto.' };
    }
    return field;
  });
}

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
          text('value', 'Valor (si es un número, se anima)', {
            max: 30,
            pattern: /^(?!0\d)/,
            patternMessage: 'Un número no puede empezar con 0.'
          }),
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
          text('code', 'Enlace del reel', {
            requiredMessage: 'Pega el enlace del reel de Instagram.',
            max: 2048,
            pattern: REEL_CODE,
            patternMessage: 'Pega el enlace completo del reel, por ejemplo https://www.instagram.com/reel/DbUTPzYRWLS/'
          }),
          text('eyebrow', 'Antetítulo', { max: 40 }),
          text('title', 'Título', { max: 60 }),
          image('image', 'Portada del reel', { crop: [720, 1280], requiredMessage: 'Importa la portada de Instagram o sube una imagen.' }),
          text('imageAlt', 'Descripción de la portada (para accesibilidad)', { max: 200 })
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
    image('ogImage', 'Imagen al compartir (1200 × 630)', { crop: [1200, 630] }),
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
    if (field.required) report.error(path, field.requiredMessage ?? 'Este campo es obligatorio.');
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
  if (field.type === 'pdf' && !PDF_PATH.test(value)) report.error(path, 'Archivo PDF no válido. Vuelve a subirlo.');
}

function validateFields(fields, object, basePath, report) {
  for (const field of fields) {
    const path = basePath ? `${basePath}.${field.key}` : field.key;
    const value = object[field.key];
    // Pieza quitada: si el campo está vacío o ausente no se exige.
    if (field.removed && (value === undefined || value === '' || (Array.isArray(value) && !value.length))) continue;
    switch (field.type) {
      case 'text':
      case 'textarea':
      case 'url':
      case 'image':
      case 'pdf':
        validateString(field, value, path, report);
        break;
      case 'icon':
        if (typeof value !== 'string' || !Object.hasOwn(field.options, value)) {
          report.error(path, 'Elige un ícono de la lista.');
        }
        break;
      case 'boolean':
        if (typeof value !== 'boolean') report.error(path, 'Debe ser sí o no.');
        break;
      case 'group':
        if (!isObject(value)) report.error(path, 'Falta este grupo de campos.');
        else validateFields(field.fields, value, path, report);
        break;
      case 'list':
        if (field.optional && value === undefined) break;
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

const PIECE_ROLES = ['paragraph', 'heading', 'subheading'];

function validatePieces(item, path, report) {
  if (!Object.hasOwn(item, 'pieces')) return;
  const base = `${path}.pieces`;
  if (!Array.isArray(item.pieces)) return report.error(base, 'Las piezas deben ser una lista.');
  if (item.pieces.length > MAX_PIECES) report.error(base, `Puede tener como máximo ${MAX_PIECES} piezas.`);
  const known = new Map(piecesFor(item.type).map((piece) => [piece.id, piece]));
  const seen = new Set();
  item.pieces.forEach((piece, index) => {
    const at = `${base}.${index}`;
    if (!isObject(piece)) return report.error(at, 'Pieza no válida.');
    if (!isFreePiece(piece)) {
      const definition = known.get(piece.ref);
      if (!definition) return report.error(`${at}.ref`, `Pieza desconocida: ${piece.ref}.`);
      if (seen.has(piece.ref)) report.error(`${at}.ref`, `La pieza «${definition.label}» está repetida.`);
      seen.add(piece.ref);
      for (const key of Object.keys(piece)) {
        if (!['ref', 'style', 'layout'].includes(key)) report.error(`${at}.${key}`, 'Ajuste desconocido.');
      }
      validateBlockExtras(piece, definition.kind === 'image' ? 'image' : 'text', at, report);
      return;
    }
    const kind = freeKind(piece);
    const fields = blockFields(piece);
    const allowed = new Set([...fields.map(({ key }) => key), 'layout', 'style', 'role']);
    if (!Object.hasOwn(piece, kind) || Object.keys(piece).some((key) => !allowed.has(key))) {
      return report.error(at, 'Elige una pieza de texto, imagen o PDF.');
    }
    validateFields(fields, piece, at, report);
    if (Object.hasOwn(piece, 'role') && (kind !== 'text' || !PIECE_ROLES.includes(piece.role))) {
      report.error(`${at}.role`, `El tipo de texto debe ser ${PIECE_ROLES.join(', ')}.`);
    }
    validateBlockExtras(piece, kind === 'image' ? 'image' : 'text', at, report);
  });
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
    const id = sectionDefinition(item?.type)?.id;
    if (id && item.visible === true) report.visibleIds.add(id);
  }

  if (!isObject(content.settings)) report.error('settings', 'Faltan los ajustes generales.');
  else validateFields(SETTINGS_FIELDS, content.settings, 'settings', report);

  const seen = new Set();
  content.sections.forEach((item, index) => {
    const path = `sections.${index}`;
    const definition = sectionDefinition(item?.type);
    if (!definition) {
      report.error(`${path}.type`, `Tipo de sección desconocido: ${item?.type}.`);
      return;
    }
    if (seen.has(item.type)) report.error(`${path}.type`, `La sección «${definition.label}» está repetida.`);
    seen.add(item.type);
    if (typeof item.visible !== 'boolean') report.error(`${path}.visible`, 'Indica si la sección es visible.');
    validateFields(sectionFields(item), item, path, report);
    validatePieces(item, path, report);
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

/* ---------- Normalización, imágenes y formato ---------- */

const normalizeString = (field, value) => {
  if (typeof value !== 'string') return value;
  const unified = field.type === 'textarea' ? value.replace(/\r\n?/g, '\n') : value;
  return unified.trim();
};

function normalizeFields(fields, object) {
  const out = {};
  for (const field of fields) {
    if (!Object.hasOwn(object, field.key)) continue;
    const value = object[field.key];
    switch (field.type) {
      case 'group':
        out[field.key] = isObject(value) ? normalizeFields(field.fields, value) : value;
        break;
      case 'list':
        if (field.optional && Array.isArray(value) && !value.length) break;
        out[field.key] = Array.isArray(value)
          ? value.map((item) => (isObject(item) ? normalizeFields(field.fields, item) : item))
          : value;
        break;
      case 'boolean':
        out[field.key] = value;
        break;
      default:
        out[field.key] = normalizeString(field, value);
    }
  }
  return out;
}

const FREE_FIELDS = [...BLOCKS.fields, ...PDF_FIELDS];

/** Normaliza las piezas de plantilla y las piezas libres de texto, imagen o PDF. */
function normalizePiece(piece) {
  if (!isObject(piece)) return piece;
  const out = {};
  if (isFreePiece(piece)) {
    for (const field of FREE_FIELDS) {
      if (Object.hasOwn(piece, field.key)) out[field.key] = normalizeString(field, piece[field.key]);
    }
    if (Object.hasOwn(piece, 'role')) out.role = piece.role;
  } else {
    out.ref = piece.ref;
  }
  for (const key of ['style', 'layout']) {
    if (Object.hasOwn(piece, key)) out[key] = structuredClone(piece[key]);
  }
  return out;
}

/**
  Copia del contenido con solo las claves del esquema, textos recortados y
  saltos de línea unificados. No corrige formas inválidas (una lista que no es
  lista, un ícono que no es texto): las deja para que validateContent las
  reporte. El servidor publica siempre el resultado de esta función.
*/
export function normalizeContent(content) {
  if (!isObject(content)) return content;
  return {
    settings: isObject(content.settings) ? normalizeFields(SETTINGS_FIELDS, content.settings) : content.settings,
    sections: Array.isArray(content.sections)
      ? content.sections.map((item) => {
        const definition = sectionDefinition(item?.type);
        if (!definition || !isObject(item)) return item;
        const out = { type: item.type, visible: item.visible, ...normalizeFields(definition.fields, item) };
        // Migración idempotente: blocks/blocksAt → pieces; sin pieces se crean las de por defecto.
        const pieces = Object.hasOwn(item, 'pieces') && !Array.isArray(item.pieces) ? item.pieces
          : Array.isArray(item.pieces) ? item.pieces : migrateBlocks(item);
        out.pieces = Array.isArray(pieces) ? pieces.map(normalizePiece) : pieces;
        return out;
      })
      : content.sections
  };
}

/** Cada archivo con la ruta de su campo, incluidas las secciones ocultas. */
export function collectFiles(content, types = ['image', 'pdf']) {
  const found = [];
  const walk = (fields, object, basePath) => {
    for (const field of fields) {
      const value = object[field.key];
      const path = `${basePath}.${field.key}`;
      if (types.includes(field.type) && typeof value === 'string' && value) {
        found.push({ path, value });
      } else if (field.type === 'group' && isObject(value)) {
        walk(field.fields, value, path);
      } else if (field.type === 'list' && Array.isArray(value)) {
        value.forEach((item, index) => {
          if (isObject(item)) walk(field.fields, item, `${path}.${index}`);
        });
      }
    }
  };
  if (!isObject(content)) return found;
  if (isObject(content.settings)) walk(SETTINGS_FIELDS, content.settings, 'settings');
  if (Array.isArray(content.sections)) {
    content.sections.forEach((item, index) => {
      const definition = sectionDefinition(item?.type);
      if (!definition || !isObject(item)) return;
      walk(definition.fields, item, `sections.${index}`);
      if (Array.isArray(item.pieces)) {
        item.pieces.forEach((piece, at) => {
          if (isObject(piece) && isFreePiece(piece)) walk(blockFields(piece), piece, `sections.${index}.pieces.${at}`);
        });
      }
    });
  }
  return found;
}

export const collectImages = (content) => collectFiles(content, ['image']);

/** Formato con el que se guarda content/site.json. */
export const serializeContent = (content) => `${JSON.stringify(content, null, 2)}\n`;
