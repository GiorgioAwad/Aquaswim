/*
  Cliente mínimo de la API REST de GitHub para publicar contenido: lee la
  rama, archivos y árboles; crea blobs, árboles y commits; mueve la rama sin
  forzar; y lee los estados de despliegue que Vercel reporta sobre un commit.
  El token (fine-grained, solo este repositorio) nunca sale del servidor.
*/

export class GitHubError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
  }
}

const API = 'https://api.github.com';
const encodePath = (path) => path.split('/').map(encodeURIComponent).join('/');

export const DEFAULT_TIMEOUT_MS = 10_000;

export function createGitHub({ token, owner, repo, fetch = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS }) {
  const base = `${API}/repos/${owner}/${repo}`;

  async function call(method, path, body) {
    let response;
    try {
      response = await fetch(`${base}${path}`, {
        method,
        headers: {
          accept: 'application/vnd.github+json',
          authorization: `Bearer ${token}`,
          'x-github-api-version': '2022-11-28',
          'user-agent': 'aquaswim-panel',
          ...(body ? { 'content-type': 'application/json' } : {})
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs)
      });
    } catch (error) {
      throw new GitHubError(0, `GitHub no responde: ${error.message}`);
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new GitHubError(response.status, data?.message ?? `GitHub respondió ${response.status}.`);
    return data;
  }

  return {
    async getBranchHead(branch) {
      const ref = await call('GET', `/git/ref/heads/${encodePath(branch)}`);
      return ref.object.sha;
    },

    async getCommit(sha) {
      const commit = await call('GET', `/git/commits/${sha}`);
      return { sha: commit.sha, tree: commit.tree.sha };
    },

    async getTreePaths(treeSha) {
      const tree = await call('GET', `/git/trees/${treeSha}?recursive=1`);
      if (tree.truncated) throw new GitHubError(0, 'El repositorio es demasiado grande para leer su árbol completo.');
      return new Set(tree.tree.filter((entry) => entry.type === 'blob').map((entry) => entry.path));
    },

    async getFile(path, ref) {
      try {
        const file = await call('GET', `/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`);
        return { sha: file.sha, text: Buffer.from(file.content, 'base64').toString('utf8') };
      } catch (error) {
        if (error.status === 404) return null;
        throw error;
      }
    },

    async createBlob(bytes) {
      const blob = await call('POST', '/git/blobs', { content: Buffer.from(bytes).toString('base64'), encoding: 'base64' });
      return blob.sha;
    },

    async createTree(baseTree, entries) {
      const tree = await call('POST', '/git/trees', {
        base_tree: baseTree,
        tree: entries.map((entry) => ({
          path: entry.path,
          mode: '100644',
          type: 'blob',
          ...('content' in entry ? { content: entry.content } : { sha: entry.sha })
        }))
      });
      return tree.sha;
    },

    async createCommit({ message, tree, parent, author }) {
      const commit = await call('POST', '/git/commits', { message, tree, parents: [parent], author });
      return commit.sha;
    },

    async updateBranch(branch, sha) {
      await call('PATCH', `/git/refs/heads/${encodePath(branch)}`, { sha, force: false });
    },

    async getCombinedStatus(sha) {
      const combined = await call('GET', `/commits/${sha}/status`);
      return combined.statuses.map(({ context, state, target_url: targetUrl, description }) =>
        ({ context, state, targetUrl, description }));
    },

    async getDeployments(sha) {
      const deployments = await call('GET', `/deployments?sha=${sha}&per_page=10`);
      return deployments.map(({ id, environment }) => ({ id, environment }));
    },

    async getDeploymentStatus(id) {
      const [latest] = await call('GET', `/deployments/${id}/statuses?per_page=1`);
      return latest
        ? { state: latest.state, environmentUrl: latest.environment_url, targetUrl: latest.target_url }
        : null;
    }
  };
}
