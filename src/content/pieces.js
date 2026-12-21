/*
  Registro de piezas: cada sección es una lista ordenada de piezas.
  Una pieza de plantilla ({ ref }) dibuja parte del contenido de su sección; una
  pieza libre ({ text } o { image, imageAlt }) es una cajita. No importa el
  esquema (schema.js importa este módulo): solo describe qué campos pertenecen
  a cada pieza. Los tests comprueban que coincide con SECTION_TYPES.

  kind: 'text' (puede salir de su sección) | 'image' (igual) | 'component' (solo se reordena).
  heading: la pieza es el título de la sección (al pasar a texto libre toma role 'heading').
  defaultLayout: layout que se usa mientras la pieza no tenga uno propio.
*/
const CUSTOM = /^extra-[a-f0-9]{12}$/;
const TITLE = ['title', 'titleAccent', 'titleBreak'];

const eyebrow = (fields = ['eyebrow'], label = 'Antetítulo') => ({ id: 'eyebrow', label, kind: 'text', fields });
const title = (fields = TITLE, label = 'Título') => ({ id: 'title', label, kind: 'text', heading: true, fields });
const intro = (fields = ['intro'], label = 'Introducción') => ({ id: 'intro', label, kind: 'text', fields });
const component = (id, label, fields, extra = {}) => ({ id, label, kind: 'component', fields, ...extra });

export const PIECES = {
  hero: [
    eyebrow(),
    title(['titleLine1', 'titleLine2']),
    { id: 'lead', label: 'Texto de entrada', kind: 'text', fields: ['lead'] },
    component('buttons', 'Botones', ['primaryCta', 'secondaryCta'])
  ],
  stats: [component('figures', 'Cifras', ['items'])],
  programs: [
    eyebrow(), title(), intro(),
    component('cards', 'Tarjetas de programas', ['items'])
  ],
  institutional: [
    { ...eyebrow(), defaultLayout: { width: '1/2' } },
    { ...title(), defaultLayout: { width: '1/2' } },
    { ...intro(['intro']), defaultLayout: { width: '1/2', valign: 'end' } },
    component('identity', 'Misión y visión', ['identity']),
    component('values', 'Valores', ['valuesTitle', 'valuesTitleAccent', 'values']),
    component('objectives', 'Objetivos', ['objectivesLabel', 'objectivesTitle', 'objectivesIntro', 'objectives']),
    component('recognitions', 'Reconocimientos', ['recognitions'])
  ],
  method: [
    title(), intro(['intro'], 'Texto'),
    component('link', 'Enlace', ['link']),
    component('principles', 'Principios', ['principles'])
  ],
  team: [
    { id: 'photo', label: 'Foto', kind: 'image', fields: ['image', 'imageAlt'] },
    title(),
    { id: 'subtitle', label: 'Subtítulo', kind: 'text', fields: ['subtitle'] },
    { id: 'quote', label: 'Cita', kind: 'text', fields: ['quote'] },
    component('commitments', 'Compromisos', ['commitments'])
  ],
  reels: [
    eyebrow(), title(), intro(),
    component('reels', 'Videos', ['items']),
    component('more', 'Enlace a Instagram', ['moreLabel'])
  ],
  resources: [
    eyebrow(), title(),
    component('links', 'Enlaces', ['items'])
  ],
  location: [
    { id: 'photo', label: 'Foto', kind: 'image', fields: ['image', 'imageAlt'] },
    eyebrow(['eyebrow']),
    { id: 'city', label: 'Ciudad', kind: 'text', heading: true, fields: ['city'] },
    { id: 'address', label: 'Dirección', kind: 'text', fields: ['address'] },
    component('directions', 'Botón de cómo llegar', ['directionsLabel', 'directionsUrl']),
    component('map', 'Mapa', ['mapQuery'])
  ],
  signup: [
    eyebrow(), title(), intro(),
    component('form', 'Formulario de inscripción', [
      'formTitle', 'formIntro', 'selectLabel', 'selectPlaceholder', 'submitLabel',
      'statusText', 'whatsappLead', 'whatsappLabel'
    ])
  ],
  custom: [
    { id: 'title', label: 'Título', kind: 'text', heading: true, fields: ['title'] },
    { id: 'body', label: 'Texto', kind: 'text', fields: ['body'] },
    { id: 'photo', label: 'Foto', kind: 'image', fields: ['image', 'imageAlt'] }
  ]
};

/** Campos que no son de ninguna pieza (menú, imagen de fondo…): van en «Ajustes de la sección». */
const SECTION_ONLY = {
  hero: ['nav', 'image'], stats: [], programs: ['nav'], institutional: ['nav'], method: ['nav', 'image'],
  team: ['nav'], reels: ['nav'], resources: [], location: ['nav'], signup: ['nav'], custom: ['nav']
};

export const MAX_PIECES = 40;
export const isFreePiece = (piece) => !Object.hasOwn(piece, 'ref');
export const freeKind = (piece) => Object.hasOwn(piece, 'text') ? 'text' : Object.hasOwn(piece, 'pdf') ? 'pdf' : 'image';
export const FREE_LABELS = { text: 'Texto', image: 'Imagen', pdf: 'PDF' };

const key = (type) => (typeof type === 'string' && CUSTOM.test(type) ? 'custom' : type);

export const piecesFor = (type) => (Object.hasOwn(PIECES, key(type)) ? PIECES[key(type)] : []);
export const defaultPieces = (type) => piecesFor(type).map(({ id }) => ({ ref: id }));
export const pieceFields = (type, ref) => piecesFor(type).find((piece) => piece.id === ref)?.fields ?? [];
export const sectionOnlyFields = (type) => SECTION_ONLY[key(type)] ?? [];

/** Antiguos blocks → piezas libres: al inicio si blocksAt === 'start', si no al final. */
export function migrateBlocks(section) {
  const blocks = Array.isArray(section.blocks) ? section.blocks : [];
  return section.blocksAt === 'start' ? [...blocks, ...defaultPieces(section.type)] : [...defaultPieces(section.type), ...blocks];
}

/** section.pieces, o las de por defecto con los bloques antiguos migrados. */
export const sectionPieces = (section) => (Array.isArray(section?.pieces) ? section.pieces : migrateBlocks(section ?? {}));
