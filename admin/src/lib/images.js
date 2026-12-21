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
const EXTENSIONS = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };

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
