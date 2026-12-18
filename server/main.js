/*
  Arma la API desde las variables de entorno. Si falta alguna, la API responde
  "El panel no está configurado todavía." y el log de Vercel dice cuál falta.
*/
import { loadConfig } from './config.js';
import { createRedis } from './redis.js';
import { createGitHub } from './github.js';
import { createApp } from './app.js';
import { json } from './http.js';

export function createAppFromEnv(env) {
  let config;
  try {
    config = loadConfig(env);
  } catch (error) {
    console.error('[api] configuración incompleta:', error.message);
    return async () => json(500, { error: 'El panel no está configurado todavía.', code: 'notConfigured' });
  }
  return createApp({
    redis: createRedis(config.redis),
    github: createGitHub(config.github),
    branch: config.contentBranch,
    siteOrigin: config.siteOrigin
  });
}
