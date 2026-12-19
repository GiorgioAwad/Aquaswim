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

/** Busca una definición solo entre las claves propias (evita 'constructor', '__proto__', etc.). */
export const sectionDefinition = (type) =>
  typeof type === 'string' && Object.hasOwn(SECTION_TYPES, type) ? SECTION_TYPES[type] : undefined;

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
        return { type: item.type, visible: item.visible, ...normalizeFields(definition.fields, item) };
      })
      : content.sections
  };
}

/** Cada imagen del contenido con la ruta de su campo. Incluye las secciones ocultas. */
export function collectImages(content) {
  const found = [];
  const walk = (fields, object, basePath) => {
    for (const field of fields) {
      const value = object[field.key];
      const path = `${basePath}.${field.key}`;
      if (field.type === 'image' && typeof value === 'string' && value) {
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
      if (definition && isObject(item)) walk(definition.fields, item, `sections.${index}`);
    });
  }
  return found;
}

/** Formato con el que se guarda content/site.json. */
export const serializeContent = (content) => `${JSON.stringify(content, null, 2)}\n`;
