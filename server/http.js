/*
  Utilidades HTTP de la API del panel: respuestas JSON, errores con estado,
  lectura del cuerpo con límite, cookie de sesión, control de origen e IP.
  Solo usa APIs web estándar (Request, Response), así que corre igual en
  Vercel, en las pruebas y en el servidor de desarrollo.
*/

export const SESSION_COOKIE = 'aq_session';

/** La cookie dura 7 días; la sesión real vence en Redis tras 12 horas sin uso. */
export const COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export class HttpError extends Error {
  constructor(status, message, details = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-robots-tag': 'noindex, nofollow',
  'x-content-type-options': 'nosniff'
};

export function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...headers } });
}

export async function readBytes(request, maxBytes, tooLarge = 'La petición es demasiado grande.') {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new HttpError(413, tooLarge);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > maxBytes) throw new HttpError(413, tooLarge);
  return bytes;
}

export async function readJson(request, maxBytes) {
  const type = (request.headers.get('content-type') ?? '').toLowerCase();
  if (!type.startsWith('application/json')) throw new HttpError(415, 'El cuerpo debe ser JSON.');
  const bytes = await readBytes(request, maxBytes);
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new HttpError(400, 'El cuerpo no es un JSON válido.');
  }
}

export function readCookie(request, name) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const index = part.indexOf('=');
    if (index !== -1 && part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

const COOKIE_FLAGS = 'Path=/; HttpOnly; Secure; SameSite=Strict';

export const sessionCookie = (token) =>
  `${SESSION_COOKIE}=${token}; ${COOKIE_FLAGS}; Max-Age=${COOKIE_MAX_AGE_SECONDS}`;

export const clearedSessionCookie = () => `${SESSION_COOKIE}=; ${COOKIE_FLAGS}; Max-Age=0`;

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
  Las peticiones que modifican algo deben venir de una página del mismo sitio:
  la cabecera Origin debe ser el origen de la propia petición (así funciona
  también en los despliegues de vista previa) o SITE_ORIGIN.
*/
export function checkOrigin(request, siteOrigin) {
  if (!MUTATING.has(request.method)) return;
  const origin = request.headers.get('origin');
  const allowed = [new URL(request.url).origin, siteOrigin].filter(Boolean);
  if (!origin || !allowed.includes(origin)) {
    throw new HttpError(403, 'Origen no permitido.', { code: 'badOrigin' });
  }
}

/** En Vercel, x-forwarded-for la pone la plataforma y su primera IP es la del cliente. */
export function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip')?.trim() || 'desconocida';
}
