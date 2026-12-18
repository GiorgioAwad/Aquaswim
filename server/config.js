/*
  Configuración del servidor desde las variables de entorno de Vercel.
  CONTENT_BRANCH es obligatoria a propósito: si faltara en un despliegue de
  prueba, no debe publicarse en main por descuido. Upstash, conectado desde el
  Marketplace, puede llamar a sus variables UPSTASH_REDIS_REST_* o
  KV_REST_API_*: se aceptan ambas.
*/

const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

const redisVars = (env) => ({
  url: env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL,
  token: env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN
});

const missingRedis = (redis) => [
  ...(redis.url ? [] : ['UPSTASH_REDIS_REST_URL (o KV_REST_API_URL)']),
  ...(redis.token ? [] : ['UPSTASH_REDIS_REST_TOKEN (o KV_REST_API_TOKEN)'])
];

const fail = (missing) => {
  throw new Error(`Faltan variables de entorno: ${missing.join(', ')}.`);
};

export function loadRedisConfig(env = process.env) {
  const redis = redisVars(env);
  const missing = missingRedis(redis);
  if (missing.length) fail(missing);
  return redis;
}

export function loadConfig(env = process.env) {
  const redis = redisVars(env);
  const missing = [
    ...['GITHUB_TOKEN', 'GITHUB_REPO', 'CONTENT_BRANCH'].filter((name) => !env[name]),
    ...missingRedis(redis)
  ];
  if (missing.length) fail(missing);
  if (!REPO.test(env.GITHUB_REPO)) throw new Error('GITHUB_REPO debe tener la forma dueño/repositorio.');
  const [owner, repo] = env.GITHUB_REPO.split('/');
  return {
    github: { token: env.GITHUB_TOKEN, owner, repo },
    contentBranch: env.CONTENT_BRANCH,
    siteOrigin: env.SITE_ORIGIN ? new URL(env.SITE_ORIGIN).origin : null,
    redis
  };
}
