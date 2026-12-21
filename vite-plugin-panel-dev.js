/*
  Solo en `npm run dev`: monta la API del panel sobre Redis y GitHub falsos
  (tests/fakes/backend.js), así el panel se puede usar y probar sin
  credenciales. Nada de esto entra en el build ni en Vercel.

  Convierte la petición de Node en un Request web, llama a la API y copia la
  Response de vuelta. También sirve /uploads/<hash>.<ext>, que en producción
  sirve Vercel desde public/uploads/ después de publicar.
*/

const UPLOAD = /^\/uploads\/([0-9a-f]{32}\.(webp|jpg|png|pdf))$/;
const TYPES = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' };
// Cabeceras propias de la conexión de Node, que no forman parte de la petición.
const HOP_BY_HOP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'http2-settings']);

export async function toWebRequest(req) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || HOP_BY_HOP.has(name)) continue;
    for (const item of Array.isArray(value) ? value : [value]) headers.append(name, item);
  }
  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    body = Buffer.concat(chunks);
  }
  return new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, { method: req.method, headers, body });
}

export async function sendWebResponse(res, response) {
  res.statusCode = response.status;
  response.headers.forEach((value, name) => {
    if (name !== 'set-cookie') res.setHeader(name, value);
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader('set-cookie', cookies);
  res.end(Buffer.from(await response.arrayBuffer()));
}

export default function panelDev() {
  let backend;
  return {
    name: 'aquaswim-panel-dev',
    apply: 'serve',
    configureServer(server) {
      backend ??= import('./tests/fakes/backend.js').then(async ({ createDevBackend, DEV_USERS }) => {
        const created = await createDevBackend();
        const { username, password } = DEV_USERS.admin;
        server.config.logger.info(`\n  Panel de prueba en /admin/ — usuario «${username}», contraseña «${password}»\n`);
        return created;
      });
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];
        try {
          if (pathname === '/api' || pathname.startsWith('/api/')) {
            const { handle } = await backend;
            return await sendWebResponse(res, await handle(await toWebRequest(req)));
          }
          const upload = UPLOAD.exec(pathname);
          if (upload && req.method === 'GET') {
            const bytes = (await backend).github.fileBytes(`public/uploads/${upload[1]}`);
            if (bytes) {
              res.setHeader('content-type', TYPES[upload[2]]);
              return res.end(bytes);
            }
          }
        } catch (error) {
          return next(error);
        }
        return next();
      });
    }
  };
}
