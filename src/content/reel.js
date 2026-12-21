export const REEL_CODE = /^[A-Za-z0-9_-]{5,20}$/;
export const reelLink = (code) => 'https://www.instagram.com/reel/' + code + '/';

// El contenido publicado conserva solo el identificador, sin parámetros de seguimiento.
export function parseReel(input) {
  const value = input.trim();
  if (REEL_CODE.test(value)) return value;
  const link = /^(?:https?:\/\/)?(?:(?:www|m)\.)?instagram\.com\/(?:[\w.]+\/)?(?:reels?|p)\/([A-Za-z0-9_-]{5,20})\/?(?:[?#].*)?$/i;
  return value.match(link)?.[1] ?? null;
}
