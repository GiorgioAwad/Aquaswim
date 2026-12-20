/*
  GitHub falso en memoria con la misma interfaz que server/github.js.
  Guarda blobs, árboles (ruta → blob) y commits. Sirve para simular que otra
  persona publica (pushExternal) o que la rama avanza justo antes de moverla
  (beforeUpdateBranch), y para fijar los estados que reportaría Vercel.
*/
import { createHash } from 'node:crypto';
import { GitHubError } from '../../server/github.js';
import { collectImages, serializeContent } from '../../src/content/schema.js';
import { loadSite } from '../helpers.js';

const sha1 = (text) => createHash('sha1').update(text).digest('hex');

export function createFakeGitHub({ branch = 'main', files = {} } = {}) {
  const blobs = new Map();
  const trees = new Map();
  const commits = new Map();
  const refs = new Map();
  const statuses = new Map();
  const deployments = new Map();
  let counter = 0;

  const addBlob = (data) => {
    const buffer = Buffer.from(data);
    const sha = sha1(`blob ${buffer.toString('base64')}`);
    blobs.set(sha, buffer);
    return sha;
  };
  const addTree = (paths) => {
    counter += 1;
    const sha = sha1(`tree ${counter}`);
    trees.set(sha, new Map(paths));
    return sha;
  };
  const addCommit = (commit) => {
    counter += 1;
    const sha = sha1(`commit ${counter}`);
    commits.set(sha, commit);
    return sha;
  };
  const need = (map, sha, what) => {
    if (!map.has(sha)) throw new GitHubError(404, `${what} no encontrado`);
    return map.get(sha);
  };

  const initialTree = addTree(Object.entries(files).map(([path, content]) => [path, addBlob(content)]));
  refs.set(branch, addCommit({ tree: initialTree, parents: [], message: 'Inicial', author: null }));

  const api = {
    beforeUpdateBranch: null,

    async getBranchHead(name) {
      return need(refs, name, 'rama');
    },
    async getCommit(sha) {
      return { sha, tree: need(commits, sha, 'commit').tree };
    },
    async getTreePaths(treeSha) {
      return new Set(need(trees, treeSha, 'árbol').keys());
    },
    async getFile(path, ref) {
      const commit = commits.get(refs.get(ref) ?? ref);
      const blobSha = commit && trees.get(commit.tree).get(path);
      return blobSha ? { sha: blobSha, text: blobs.get(blobSha).toString('utf8') } : null;
    },
    async createBlob(bytes) {
      return addBlob(bytes);
    },
    async createTree(baseTree, entries) {
      const paths = new Map(need(trees, baseTree, 'árbol'));
      for (const entry of entries) {
        const sha = 'content' in entry ? addBlob(entry.content) : entry.sha;
        need(blobs, sha, 'blob');
        paths.set(entry.path, sha);
      }
      return addTree(paths);
    },
    async createCommit({ message, tree, parent, author }) {
      need(trees, tree, 'árbol');
      need(commits, parent, 'commit');
      return addCommit({ tree, parents: [parent], message, author });
    },
    async updateBranch(name, sha) {
      if (api.beforeUpdateBranch) {
        const hook = api.beforeUpdateBranch;
        api.beforeUpdateBranch = null;
        await hook();
      }
      if (need(commits, sha, 'commit').parents[0] !== refs.get(name)) {
        throw new GitHubError(422, 'Update is not a fast forward');
      }
      refs.set(name, sha);
    },
    async getCombinedStatus(sha) {
      return statuses.get(sha) ?? [];
    },
    async getDeployments(sha) {
      return (deployments.get(sha) ?? []).map(({ id, environment }) => ({ id, environment }));
    },
    async getDeploymentStatus(id) {
      const deployment = [...deployments.values()].flat().find((item) => item.id === id);
      return deployment?.statuses.at(-1) ?? null;
    },

    /* Ayudas para las pruebas */
    head: () => refs.get(branch),
    commitInfo: (sha) => commits.get(sha),
    /** Bytes de un archivo en la cabeza de la rama; el servidor de desarrollo sirve así /uploads. */
    fileBytes(path) {
      const commit = commits.get(refs.get(branch));
      const sha = trees.get(commit.tree).get(path);
      return sha ? blobs.get(sha) : null;
    },
    pushExternal(changes) {
      const head = refs.get(branch);
      const paths = new Map(trees.get(commits.get(head).tree));
      for (const [path, content] of Object.entries(changes)) paths.set(path, addBlob(content));
      const sha = addCommit({ tree: addTree(paths), parents: [head], message: 'Cambio externo', author: null });
      refs.set(branch, sha);
      return sha;
    },
    setStatuses(sha, list) {
      statuses.set(sha, list);
    },
    addDeployment(sha, { id, environment = 'Production', statuses: list = [] }) {
      deployments.set(sha, [...(deployments.get(sha) ?? []), { id, environment, statuses: list }]);
    }
  };
  return api;
}

/** GitHub falso con el sitio actual: site.json y un archivo por cada imagen que usa. */
export function createSiteRepo() {
  const site = loadSite();
  const files = { 'content/site.json': serializeContent(site) };
  for (const { value } of collectImages(site)) files[`public${value}`] = 'imagen';
  return createFakeGitHub({ branch: 'main', files });
}
