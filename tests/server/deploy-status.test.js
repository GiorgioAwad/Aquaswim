import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deployStatus } from '../../server/deploy-status.js';

const SHA = 'a'.repeat(40);
const stub = ({ statuses = [], deployments = [], deploymentStatus = null } = {}) => ({
  getCombinedStatus: async () => statuses,
  getDeployments: async () => deployments,
  getDeploymentStatus: async () => deploymentStatus
});

test('usa el estado del commit que reporta Vercel', async () => {
  const vercel = (state) => stub({ statuses: [{ context: 'Vercel', state, targetUrl: 'https://vercel.com/x' }] });
  assert.deepEqual(await deployStatus(vercel('pending'), SHA), { state: 'building', url: 'https://vercel.com/x' });
  assert.deepEqual(await deployStatus(vercel('success'), SHA), { state: 'ready', url: 'https://vercel.com/x' });
  assert.deepEqual(await deployStatus(vercel('failure'), SHA), { state: 'failed', url: 'https://vercel.com/x' });
  assert.deepEqual(await deployStatus(vercel('error'), SHA), { state: 'failed', url: 'https://vercel.com/x' });
});

test('ignora estados de otros servicios', async () => {
  const github = stub({ statuses: [{ context: 'ci/otro', state: 'failure', targetUrl: null }] });
  assert.deepEqual(await deployStatus(github, SHA), { state: 'waiting', url: null });
});

test('si no hay estado del commit, usa el último estado del deployment', async () => {
  const deployments = [{ id: 7, environment: 'Production' }];
  const building = stub({ deployments, deploymentStatus: { state: 'in_progress', environmentUrl: '', targetUrl: 'https://vercel.com/y' } });
  assert.deepEqual(await deployStatus(building, SHA), { state: 'building', url: 'https://vercel.com/y' });
  const ready = stub({ deployments, deploymentStatus: { state: 'success', environmentUrl: 'https://a.vercel.app', targetUrl: 'https://vercel.com/y' } });
  assert.deepEqual(await deployStatus(ready, SHA), { state: 'ready', url: 'https://a.vercel.app' });
  assert.deepEqual(await deployStatus(stub({ deployments }), SHA), { state: 'waiting', url: null });
});

test('sin nada reportado todavía, espera', async () => {
  assert.deepEqual(await deployStatus(stub(), SHA), { state: 'waiting', url: null });
});
