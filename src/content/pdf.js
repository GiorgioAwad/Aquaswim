export const MAX_PDF_BYTES = 4 * 1024 * 1024;
export const PDF_PATH = /^\/uploads\/[a-f0-9]{32}\.pdf$/;
export const PDF_TOO_LARGE = 'El PDF pesa más de 4 MB.';
export const INVALID_PDF = 'Elige un archivo PDF válido.';

export function hasPdfMarkers(bytes) {
  const decoder = new TextDecoder();
  return /^%PDF-[12]\.\d[\r\n]/.test(decoder.decode(bytes.subarray(0, 9))) &&
    /%%EOF[\t\r\n ]*$/.test(decoder.decode(bytes.subarray(-1024)));
}
