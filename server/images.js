/*
  Archivos subidos desde el panel. Se comprueban el formato y el tamaño, y el
  nombre sale del hash del contenido. Cada subida crea un blob en GitHub
  fuera del commit y queda anotada en Redis hasta que se publique o caduque.
*/
import { createHash } from 'node:crypto';
import { HttpError } from './http.js';
import { hasPdfMarkers, INVALID_PDF, MAX_PDF_BYTES, PDF_TOO_LARGE } from '../src/content/pdf.js';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const UPLOAD_TTL_SECONDS = 24 * 60 * 60;

const EXTENSIONS = { webp: 'webp', jpeg: 'jpg', png: 'png', pdf: 'pdf' };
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

async function storeUpload(bytes, type, { github, redis }) {
  const path = uploadPath(bytes, type);
  const sha = await github.createBlob(bytes);
  await redis.command(['SET', uploadKey(sha), path, 'EX', UPLOAD_TTL_SECONDS]);
  return { path, sha };
}

export async function storeImage(bytes, stores) {
  if (bytes.length === 0) throw new HttpError(400, 'La imagen está vacía.');
  if (bytes.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'La imagen pesa más de 2 MB.');
  const type = detectImageType(bytes);
  if (!type) throw new HttpError(415, 'El archivo no es una imagen WebP, JPEG o PNG.');
  return storeUpload(bytes, type, stores);
}

export async function storePdf(bytes, stores) {
  if (bytes.length > MAX_PDF_BYTES) throw new HttpError(413, PDF_TOO_LARGE);
  if (!hasPdfMarkers(bytes)) throw new HttpError(415, INVALID_PDF);
  return storeUpload(bytes, 'pdf', stores);
}
