import { REEL_CODE, reelLink } from '../src/content/reel.js';
import { detectImageType, MAX_IMAGE_BYTES } from './images.js';
import { HttpError, readJson } from './http.js';

// Limita también el cuerpo descomprimido, aunque el servidor no declare su tamaño.
async function readLimited(response) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_IMAGE_BYTES) throw new Error('Respuesta demasiado grande');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function imageResponse(response) {
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) {
    await response.body?.cancel();
    throw new Error('No hay imagen');
  }
  const bytes = await readLimited(response);
  const type = detectImageType(bytes);
  if (!type) throw new Error('Formato desconocido');
  return new Response(bytes, { headers: {
    'content-type': 'image/' + type,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  } });
}

// Nunca se solicita una URL enviada por el cliente ni se siguen redirecciones libres.
export async function fetchReelCover(code, fetcher = fetch) {
  if (typeof code !== 'string' || !REEL_CODE.test(code)) {
    throw new HttpError(422, 'Pega el enlace de un reel de Instagram.');
  }
  const options = { redirect: 'manual', signal: AbortSignal.timeout(9000) };
  const download = (url) => {
    const target = new URL(url);
    if (target.protocol !== 'https:' || target.port || target.username || target.password ||
        !['.cdninstagram.com', '.fbcdn.net'].some((suffix) => target.hostname.endsWith(suffix))) {
      throw new Error('Origen de imagen no permitido');
    }
    return fetcher(target.href, options).then(imageResponse);
  };

  try {
    const media = await fetcher('https://www.instagram.com/p/' + code + '/media/?size=l', options);
    if (media.ok) return await imageResponse(media);
    await media.body?.cancel();
    if (media.status >= 300 && media.status < 400) return await download(media.headers.get('location'));
  } catch {
    // Algunas publicaciones solo ofrecen la miniatura en los metadatos públicos.
  }
  try {
    const page = await fetcher(reelLink(code), options);
    if (!page.ok) {
      await page.body?.cancel();
      throw new Error('Reel no disponible');
    }
    const html = (await readLimited(page)).toString('utf8');
    const meta = html.match(/<meta\b[^>]*\bproperty=["']og:image["'][^>]*>/i)?.[0];
    const url = meta?.match(/\bcontent=["']([^"']+)["']/i)?.[1];
    if (url) return await download(url.replaceAll('&amp;', '&'));
  } catch {
    // La respuesta pública no debe incluir direcciones temporales ni datos del proveedor.
  }
  throw new HttpError(422, 'Instagram no entregó la portada. Comprueba que el reel sea público o sube una imagen.');
}

export async function reelCover({ request }) {
  const body = await readJson(request, 1024);
  return fetchReelCover(body?.code);
}
