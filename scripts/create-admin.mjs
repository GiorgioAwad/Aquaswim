/*
  Crea un administrador del panel y muestra su contraseña temporal, que
  deberá cambiar en su primer inicio de sesión.

  Uso: npm run admin:create -- <usuario> "<Nombre completo>"

  Lee las credenciales de Upstash del entorno o de .env.local. Para
  descargarlas: vercel env pull --environment=production .env.local
*/
import { loadRedisConfig } from '../server/config.js';
import { createRedis } from '../server/redis.js';
import { createUserStore } from '../server/users.js';

const [username, ...nameParts] = process.argv.slice(2);
const name = nameParts.join(' ');

if (!username || !name) {
  console.error('Uso: npm run admin:create -- <usuario> "<Nombre completo>"');
  process.exit(1);
}

try {
  const users = createUserStore(createRedis(loadRedisConfig(process.env)));
  const { user, temporaryPassword } = await users.create({ username, name, role: 'admin' });
  console.log(`Administrador creado: ${user.username} (${user.name})`);
  console.log(`Contraseña temporal: ${temporaryPassword}`);
  console.log('Deberá cambiarla en su primer inicio de sesión.');
} catch (error) {
  console.error(`No se pudo crear el administrador: ${error.message}`);
  process.exit(1);
}
