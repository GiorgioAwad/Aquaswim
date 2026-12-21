/*
  Estilo y ubicación de las cajitas (bloques de texto o imagen).
  Lo comparten el esquema, el render público y el panel. Sin dependencias del DOM.
*/
import { GOOGLE_FONTS } from './google-fonts.js';
import { sectionPieces } from './pieces.js';

export const WIDTHS = ['1/3', '1/2', '2/3', 'full'];
export const VALIGNS = ['start', 'center', 'end'];
export const ALIGNS = ['left', 'center', 'right', 'justify'];
export const FITS = ['contain', 'cover'];
export const PLACEMENTS = ['start', 'end'];

export const LIMITS = {
  size: { min: 10, max: 120 },
  lineHeight: { min: 0.8, max: 3 },
  letterSpacing: { min: -0.1, max: 0.5 },
  padding: { min: 0, max: 80 },
  radius: { min: 0, max: 60 }
};

/** Lo que se ve sin estilo; el panel lo usa como valor inicial. */
export const TEXT_DEFAULTS = {
  font: 'DM Sans', size: 18, weight: 400, color: '#f7fbff', align: 'left',
  lineHeight: 1.5, letterSpacing: 0, uppercase: false, padding: 0, radius: 0
};
export const IMAGE_DEFAULTS = { radius: 24, fit: 'contain' };

const HEX = /^#[0-9a-f]{6}$/i;
const TEXT_KEYS = ['font', 'size', 'weight', 'color', 'background', 'align', 'lineHeight',
  'letterSpacing', 'uppercase', 'padding', 'radius'];
const IMAGE_KEYS = ['radius', 'fit'];
const LAYOUT_KEYS = ['width', 'valign'];
const BASE_FONTS = ['DM Sans', 'Manrope'];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasTextStyle = (block) => 'text' in block || 'pdf' in block || 'ref' in block;
const decimals = (value, places) => Math.abs(Math.round(value * 10 ** places) - value * 10 ** places) < 1e-9;
const hasFont = (name) => typeof name === 'string' && Object.hasOwn(GOOGLE_FONTS, name);

export function validateBlockExtras(block, kind, path, report) {
  if (Object.hasOwn(block, 'layout')) {
    const layout = block.layout;
    if (!isObject(layout)) report.error(`${path}.layout`, 'Debe ser un grupo de ajustes.');
    else {
      for (const key of Object.keys(layout)) {
        if (!LAYOUT_KEYS.includes(key)) report.error(`${path}.layout.${key}`, 'Ajuste desconocido.');
      }
      if (layout.width !== undefined && !WIDTHS.includes(layout.width)) {
        report.error(`${path}.layout.width`, `El ancho debe ser ${WIDTHS.join(', ')}.`);
      }
      if (layout.valign !== undefined && !VALIGNS.includes(layout.valign)) {
        report.error(`${path}.layout.valign`, `La alineación vertical debe ser ${VALIGNS.join(', ')}.`);
      }
    }
  }
  if (!Object.hasOwn(block, 'style')) return;
  const style = block.style;
  if (!isObject(style)) return report.error(`${path}.style`, 'Debe ser un grupo de ajustes.');
  const allowed = kind === 'text' ? TEXT_KEYS : IMAGE_KEYS;
  for (const key of Object.keys(style)) {
    if (!allowed.includes(key)) report.error(`${path}.style.${key}`, 'Ajuste desconocido.');
  }
  const bad = (key, message) => report.error(`${path}.style.${key}`, message);
  const int = (key) => {
    const value = style[key];
    const { min, max } = LIMITS[key];
    if (value !== undefined && (!Number.isInteger(value) || value < min || value > max)) {
      bad(key, `Debe ser un número entero entre ${min} y ${max}.`);
    }
  };
  int('radius');
  if (kind !== 'text') {
    if (style.fit !== undefined && !FITS.includes(style.fit)) bad('fit', 'El ajuste debe ser contener o recortar.');
    return;
  }
  int('size');
  int('padding');
  if (style.font !== undefined && !hasFont(style.font)) bad('font', 'Elige una fuente de Google Fonts.');
  if (style.weight !== undefined) {
    const weights = hasFont(style.font ?? TEXT_DEFAULTS.font) ? GOOGLE_FONTS[style.font ?? TEXT_DEFAULTS.font] : [];
    if (!Number.isInteger(style.weight) || !weights.includes(style.weight)) bad('weight', 'Ese grosor no existe en esa fuente.');
  }
  for (const key of ['color', 'background']) {
    if (style[key] !== undefined && !(typeof style[key] === 'string' && HEX.test(style[key]))) {
      bad(key, 'Usa un color con el formato #rrggbb.');
    }
  }
  if (style.align !== undefined && !ALIGNS.includes(style.align)) bad('align', `La alineación debe ser ${ALIGNS.join(', ')}.`);
  const { lineHeight: lh, letterSpacing: ls } = style;
  if (lh !== undefined && (typeof lh !== 'number' || lh < LIMITS.lineHeight.min || lh > LIMITS.lineHeight.max || !decimals(lh, 1))) {
    bad('lineHeight', 'Debe estar entre 0.8 y 3, con un decimal.');
  }
  if (ls !== undefined && (typeof ls !== 'number' || ls < LIMITS.letterSpacing.min || ls > LIMITS.letterSpacing.max || !decimals(ls, 2))) {
    bad('letterSpacing', 'Debe estar entre -0.1 y 0.5, con dos decimales.');
  }
  if (style.uppercase !== undefined && typeof style.uppercase !== 'boolean') bad('uppercase', 'Debe ser sí o no.');
}

/** Texto para style="...". Se asume un bloque ya validado; aun así solo emite valores conocidos. */
export function blockInlineStyle(block, kind) {
  const style = isObject(block?.style) ? block.style : {};
  const css = [];
  const num = (key, prop, unit, min, max) => {
    const value = style[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max) css.push(`${prop}:${value}${unit}`);
  };
  if (kind !== 'text') {
    num('radius', '--block-radius', 'px', LIMITS.radius.min, LIMITS.radius.max);
    if (FITS.includes(style.fit)) css.push(`--block-fit:${style.fit}`);
    return css.join(';');
  }
  num('radius', 'border-radius', 'px', LIMITS.radius.min, LIMITS.radius.max);
  if (hasFont(style.font)) css.push(`font-family:'${style.font}',sans-serif`);
  num('size', 'font-size', 'px', LIMITS.size.min, LIMITS.size.max);
  if (Number.isInteger(style.weight) && style.weight >= 100 && style.weight <= 900) css.push(`font-weight:${style.weight}`);
  if (typeof style.color === 'string' && HEX.test(style.color)) css.push(`color:${style.color}`);
  if (typeof style.background === 'string' && HEX.test(style.background)) css.push(`background:${style.background}`);
  if (ALIGNS.includes(style.align)) css.push(`text-align:${style.align}`);
  num('lineHeight', 'line-height', '', LIMITS.lineHeight.min, LIMITS.lineHeight.max);
  num('letterSpacing', 'letter-spacing', 'em', LIMITS.letterSpacing.min, LIMITS.letterSpacing.max);
  if (style.uppercase === true) css.push('text-transform:uppercase');
  num('padding', 'padding', 'px', LIMITS.padding.min, LIMITS.padding.max);
  return css.join(';');
}

/** Familias (y pesos) de Google Fonts que usan los textos de las secciones visibles. */
export function usedFonts(content) {
  const fonts = new Map();
  for (const section of content?.sections ?? []) {
    if (!section?.visible) continue;
    for (const block of sectionPieces(section)) {
      // Piezas libres de texto y piezas de plantilla (su estilo de texto también puede traer fuente).
      if (!isObject(block) || !hasTextStyle(block) || !hasFont(block.style?.font)) continue;
      const family = block.style.font;
      const available = GOOGLE_FONTS[family];
      const weights = fonts.get(family) ?? new Set();
      const weight = Number.isInteger(block.style.weight) ? block.style.weight : TEXT_DEFAULTS.weight;
      if (available.includes(weight)) weights.add(weight);
      if (String(block.text ?? '').includes('**') && available.includes(700)) weights.add(700);
      if (!weights.size) weights.add(available.includes(400) ? 400 : available[0]);
      fonts.set(family, weights);
    }
  }
  return fonts;
}

export function googleFontsHref(content) {
  const parts = [...usedFonts(content)]
    .filter(([family]) => !BASE_FONTS.includes(family))
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([family, weights]) => `family=${family.replace(/ /g, '+')}:wght@${[...weights].sort((a, b) => a - b).join(';')}`);
  return parts.length ? `https://fonts.googleapis.com/css2?${parts.join('&')}&display=swap` : '';
}
