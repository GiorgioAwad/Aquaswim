/*
  Estado del despliegue de un commit, a partir de lo que Vercel reporta en
  GitHub: primero el estado del commit con contexto "Vercel"; si no hay, el
  último estado del deployment de ese commit; si no hay nada, todavía espera.
*/

const FROM_COMMIT_STATUS = { pending: 'building', success: 'ready', failure: 'failed', error: 'failed' };
const FROM_DEPLOYMENT = {
  queued: 'building',
  pending: 'building',
  in_progress: 'building',
  success: 'ready',
  inactive: 'ready',
  failure: 'failed',
  error: 'failed'
};
const WAITING = { state: 'waiting', url: null };

export async function deployStatus(github, sha) {
  const statuses = await github.getCombinedStatus(sha);
  const vercel = statuses.find((status) => /^vercel/i.test(status.context ?? ''));
  if (vercel) return { state: FROM_COMMIT_STATUS[vercel.state] ?? 'building', url: vercel.targetUrl || null };

  const [deployment] = await github.getDeployments(sha);
  if (!deployment) return WAITING;
  const status = await github.getDeploymentStatus(deployment.id);
  if (!status) return WAITING;
  return { state: FROM_DEPLOYMENT[status.state] ?? 'building', url: status.environmentUrl || status.targetUrl || null };
}
