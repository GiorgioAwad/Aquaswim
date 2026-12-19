import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGitHub, GitHubError } from '../../server/github.js';

const BASE = 'https://api.github.com/repos/GiorgioAwad/Aquaswim';

function client(handler) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : undefined });
    const result = handler(url, init);
    if (result instanceof Error) throw result;
    const { status = 200, body } = result;
    return new Response(JSON.stringify(body ?? {}), { status });
  };
  return { github: createGitHub({ token: 'tok', owner: 'GiorgioAwad', repo: 'Aquaswim', fetch }), calls };
}

test('getBranchHead lee la referencia con el token y la versión de la API', async () => {
  const { github, calls } = client(() => ({ body: { object: { sha: 'abc' } } }));
  assert.equal(await github.getBranchHead('main'), 'abc');
  assert.equal(calls[0].url, `${BASE}/git/ref/heads/main`);
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].headers.authorization, 'Bearer tok');
  assert.equal(calls[0].headers.accept, 'application/vnd.github+json');
  assert.equal(calls[0].headers['x-github-api-version'], '2022-11-28');
  assert.equal(calls[0].headers['user-agent'], 'aquaswim-panel');
});

test('getCommit devuelve el sha y su árbol', async () => {
  const { github, calls } = client(() => ({ body: { sha: 'c1', tree: { sha: 't1' } } }));
  assert.deepEqual(await github.getCommit('c1'), { sha: 'c1', tree: 't1' });
  assert.equal(calls[0].url, `${BASE}/git/commits/c1`);
});

test('getFile decodifica el contenido y devuelve null si no existe', async () => {
  const text = '{"título":"Inscríbete"}';
  const { github, calls } = client((url) => (url.includes('existe')
    ? { body: { sha: 's1', content: Buffer.from(text).toString('base64') } }
    : { status: 404, body: { message: 'Not Found' } }));
  assert.deepEqual(await github.getFile('content/existe.json', 'main'), { sha: 's1', text });
  assert.equal(calls[0].url, `${BASE}/contents/content/existe.json?ref=main`);
  assert.equal(await github.getFile('content/falta.json', 'abc'), null);
});

test('getTreePaths devuelve solo archivos y rechaza árboles truncados', async () => {
  const { github, calls } = client((url) => (url.includes('t1')
    ? { body: { truncated: false, tree: [{ path: 'public', type: 'tree' }, { path: 'public/a.webp', type: 'blob' }] } }
    : { body: { truncated: true, tree: [] } }));
  assert.deepEqual(await github.getTreePaths('t1'), new Set(['public/a.webp']));
  assert.equal(calls[0].url, `${BASE}/git/trees/t1?recursive=1`);
  await assert.rejects(github.getTreePaths('t2'), GitHubError);
});

test('createBlob envía los bytes en base64', async () => {
  const { github, calls } = client(() => ({ status: 201, body: { sha: 'b1' } }));
  assert.equal(await github.createBlob(new Uint8Array([1, 2, 3])), 'b1');
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].url, `${BASE}/git/blobs`);
  assert.deepEqual(calls[0].body, { content: 'AQID', encoding: 'base64' });
});

test('createTree arma entradas con contenido o con sha', async () => {
  const { github, calls } = client(() => ({ status: 201, body: { sha: 't2' } }));
  const entries = [{ path: 'content/site.json', content: '{}' }, { path: 'public/uploads/a.webp', sha: 'b1' }];
  assert.equal(await github.createTree('t1', entries), 't2');
  assert.deepEqual(calls[0].body, {
    base_tree: 't1',
    tree: [
      { path: 'content/site.json', mode: '100644', type: 'blob', content: '{}' },
      { path: 'public/uploads/a.webp', mode: '100644', type: 'blob', sha: 'b1' }
    ]
  });
});

test('createCommit usa un solo padre y el autor dado', async () => {
  const { github, calls } = client(() => ({ status: 201, body: { sha: 'c2' } }));
  const author = { name: 'Panel Aquaswim', email: 'panel@corporacionaquaswim.com' };
  assert.equal(await github.createCommit({ message: 'm', tree: 't2', parent: 'c1', author }), 'c2');
  assert.equal(calls[0].url, `${BASE}/git/commits`);
  assert.deepEqual(calls[0].body, { message: 'm', tree: 't2', parents: ['c1'], author });
});

test('updateBranch no fuerza y propaga el 422 de GitHub', async () => {
  const { github, calls } = client(() => ({ status: 422, body: { message: 'Update is not a fast forward' } }));
  await assert.rejects(github.updateBranch('main', 'c2'), (error) =>
    error instanceof GitHubError && error.status === 422 && /fast forward/.test(error.message));
  assert.equal(calls[0].url, `${BASE}/git/refs/heads/main`);
  assert.equal(calls[0].method, 'PATCH');
  assert.deepEqual(calls[0].body, { sha: 'c2', force: false });
});

test('si GitHub no responde lanza GitHubError con estado 0', async () => {
  const { github } = client(() => new TypeError('fetch failed'));
  await assert.rejects(github.getBranchHead('main'), (error) => error instanceof GitHubError && error.status === 0);
});

test('lee los estados del commit y los deployments', async () => {
  const { github, calls } = client((url) => {
    if (url.endsWith('/commits/c2/status')) {
      return { body: { statuses: [{ context: 'Vercel', state: 'success', target_url: 'https://vercel.com/x', description: 'Listo' }] } };
    }
    if (url.includes('/deployments?')) return { body: [{ id: 7, environment: 'Production' }] };
    if (url.endsWith('/deployments/7/statuses?per_page=1')) return { body: [{ state: 'success', environment_url: 'https://a.vercel.app', target_url: 'https://vercel.com/y' }] };
    return { body: [] };
  });
  assert.deepEqual(await github.getCombinedStatus('c2'), [{ context: 'Vercel', state: 'success', targetUrl: 'https://vercel.com/x', description: 'Listo' }]);
  assert.deepEqual(await github.getDeployments('c2'), [{ id: 7, environment: 'Production' }]);
  assert.equal(calls[1].url, `${BASE}/deployments?sha=c2&per_page=10`);
  assert.deepEqual(await github.getDeploymentStatus(7), { state: 'success', environmentUrl: 'https://a.vercel.app', targetUrl: 'https://vercel.com/y' });
  assert.equal(await github.getDeploymentStatus(8), null);
});

// AbortSignal.timeout no mantiene vivo el proceso: este temporizador sí, hasta que vence.
const hangs = (init) => new Promise((_, reject) => {
  const keepAlive = setTimeout(() => {}, 5000);
  init.signal.addEventListener('abort', () => {
    clearTimeout(keepAlive);
    reject(init.signal.reason);
  });
});

test('pasa una señal de timeout a fetch', async () => {
  let signal;
  const github = createGitHub({
    token: 'tok', owner: 'o', repo: 'r',
    fetch: async (url, init) => {
      signal = init.signal;
      return new Response(JSON.stringify({ object: { sha: 'abc' } }));
    }
  });
  await github.getBranchHead('main');
  assert.ok(signal instanceof AbortSignal);
});

test('si GitHub nunca responde, vence el tiempo y lanza GitHubError con estado 0', async () => {
  const github = createGitHub({ token: 'tok', owner: 'o', repo: 'r', timeoutMs: 20, fetch: async (url, init) => hangs(init) });
  await assert.rejects(github.getBranchHead('main'), (error) => error instanceof GitHubError && error.status === 0);
});

test('un AbortError o TimeoutError de fetch se convierte en GitHubError con estado 0', async () => {
  for (const name of ['AbortError', 'TimeoutError']) {
    const fetch = async () => { throw new DOMException('tiempo agotado', name); };
    const github = createGitHub({ token: 'tok', owner: 'o', repo: 'r', fetch });
    await assert.rejects(github.getBranchHead('main'), (error) => error instanceof GitHubError && error.status === 0);
  }
});
