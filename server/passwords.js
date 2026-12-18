/*
  Contraseñas del panel: scrypt de node:crypto con sal aleatoria por usuario,
  comparación en tiempo constante y normalización Unicode (NFC), para que una
  "ñ" escrita en otro teclado siga siendo la misma clave.
  Formato guardado: scrypt$N$r$p$<sal base64>$<hash base64>.
*/
import { scrypt, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

const PARAMS = { N: 16384, r: 8, p: 1 };
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 200;

const prepare = (password) => String(password).normalize('NFC');

export async function hashPassword(password) {
  const salt = randomBytes(SALT_LENGTH);
  const hash = await scryptAsync(prepare(password), salt, KEY_LENGTH, PARAMS);
  return ['scrypt', PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64'), hash.toString('base64')].join('$');
}

export async function verifyPassword(password, stored) {
  const parts = typeof stored === 'string' ? stored.split('$') : [];
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, saltText, hashText] = parts;
  const expected = Buffer.from(hashText, 'base64');
  if (expected.length !== KEY_LENGTH) return false;
  const actual = await scryptAsync(prepare(password), Buffer.from(saltText, 'base64'), KEY_LENGTH, {
    N: Number(N),
    r: Number(r),
    p: Number(p)
  });
  return timingSafeEqual(actual, expected);
}

let dummyHash;

/** Hace el mismo trabajo que verifyPassword para un usuario que no existe, y devuelve false. */
export async function rejectPassword(password) {
  dummyHash ??= hashPassword('relleno-para-usuarios-que-no-existen');
  await verifyPassword(password, await dummyHash);
  return false;
}

/** Sin 0/O, 1/l/I: se dicta o se copia sin confusiones. */
const ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function temporaryPassword() {
  let password = '';
  for (let index = 0; index < 14; index += 1) password += ALPHABET[randomInt(ALPHABET.length)];
  return password;
}

export function passwordProblem(password) {
  if (typeof password !== 'string' || password.length === 0) return 'Escribe una contraseña.';
  if ([...password].length < PASSWORD_MIN) return `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`;
  if (password.length > PASSWORD_MAX) return `La contraseña puede tener como máximo ${PASSWORD_MAX} caracteres.`;
  return null;
}
