/*
  Imágenes subidas desde el panel. El panel ya las convierte a WebP; aquí se
  comprueba el tipo real por los primeros bytes y el peso, y el nombre sale
  del hash del contenido. Cada subida crea un blob en GitHub (todavía fuera
  de cualquier commit) y queda anotada en Redis 24 horas: al publicar solo se
  aceptan blobs anotados, con la misma ruta.
*/
import { createHash } from 'node:crypto';
import { HttpError } from './http.js';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const UPLOAD_TTL_SECONDS = 24 * 60 * 60;

const EXTENSIONS = { webp: 'webp', jpeg: 'jpg', png: 'png' };
const ascii = (text) => [...text].map((char) => char.charCodeAt(0));
const startsWith = (bytes, signature, offset = 0) =>
  signature.every((byte, index) => bytes[offset + index] === byte);

export function detectImageType(bytes) {
  if (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) return 'webp';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  return null;
}

export function uploadPath(bytes, type) {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 32);
  return `/uploads/${hash}.${EXTENSIONS[type]}`;
}

export const uploadKey = (blobSha) => `upload:${blobSha}`;

export async function storeImage(bytes, { github, redis }) {
  if (bytes.length === 0) throw new HttpError(400, 'La imagen está vacía.');
  if (bytes.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'La imagen pesa más de 2 MB.');
  const type = detectImageType(bytes);
  if (!type) throw new HttpError(415, 'El archivo no es una imagen WebP, JPEG o PNG.');
  const path = uploadPath(bytes, type);
  const sha = await github.createBlob(bytes);
  await redis.command(['SET', uploadKey(sha), path, 'EX', UPLOAD_TTL_SECONDS]);
  return { path, sha };
}
