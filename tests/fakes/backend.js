/*
  API del panel con Redis y GitHub falsos, para `npm run dev` y las pruebas de
  punta a punta. Arranca con el sitio actual, un administrador y un editor
  con contraseñas conocidas, y simula que Vercel despliega cada commit
  publicado: primero "building" y, tras deployDelayMs, "ready".
*/
import { createApp } from '../../server/app.js';
import { createUserStore } from '../../server/users.js';
import { createFakeRedis } from './redis.js';
import { createSiteRepo } from './github.js';

export const DEV_USERS = {
  admin: { username: 'admin', name: 'Administración', role: 'admin', password: 'panel-de-prueba' },
  editor: { username: 'editor', name: 'Edición', role: 'editor', password: 'editor-de-prueba' }
};

export async function createDevBackend({ deployDelayMs = 1500 } = {}) {
  const redis = createFakeRedis();
  const github = createSiteRepo();
  const users = createUserStore(redis);
  for (const { username, name, role, password } of Object.values(DEV_USERS)) {
    await users.create({ username, name, role });
    await users.setPassword(username, password);
  }

  const updateBranch = github.updateBranch;
  github.updateBranch = async (name, sha) => {
    await updateBranch(name, sha);
    github.setStatuses(sha, [{ context: 'Vercel', state: 'pending', targetUrl: null }]);
    setTimeout(() => github.setStatuses(sha, [{ context: 'Vercel', state: 'success', targetUrl: null }]), deployDelayMs);
  };

  return { handle: createApp({ redis, github, branch: 'main' }), github, redis };
}
