/*
  Cliente de la API del panel. Cada error llega como ApiError con el estado
  HTTP, el mensaje en español de la API y, si los hay, su código y los errores
  por campo. Una respuesta que no es JSON (un 504 de Vercel, la página de
  protección de despliegues) o la falta de conexión dan un mensaje genérico.
*/

export const GENERIC_ERROR = 'No se pudo completar. Inténtalo en unos minutos.';
export const OFFLINE_ERROR = 'No hay conexión. Revisa tu internet e inténtalo de nuevo.';

export class ApiError extends Error {
  constructor(status, message, { code = null, errors = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

const isJson = (response) => (response.headers.get('content-type') ?? '').includes('application/json');

export function createApi({ fetch, base = '/api' }) {
  async function request(method, path, { json, body, contentType, image, signal } = {}) {
    const headers = {};
    if (json !== undefined) headers['content-type'] = 'application/json';
    else if (contentType) headers['content-type'] = contentType;
    let response;
    try {
      response = await fetch(`${base}/${path}`, {
        signal,
        method,
        headers,
        body: json !== undefined ? JSON.stringify(json) : body,
        credentials: 'same-origin'
      });
    } catch {
      throw new ApiError(0, OFFLINE_ERROR, { code: 'offline' });
    }
    if (image && response.ok && response.headers.get('content-type')?.startsWith('image/')) return response.blob();
    if (!isJson(response)) throw new ApiError(response.status, GENERIC_ERROR, { code: 'notJson' });
    let data;
    try {
      data = await response.json();
    } catch {
      throw new ApiError(response.status, GENERIC_ERROR, { code: 'notJson' });
    }
    if (!response.ok) {
      throw new ApiError(response.status, data.error || GENERIC_ERROR, { code: data.code ?? null, errors: data.errors ?? [] });
    }
    return data;
  }

  const user = (username) => `users/${encodeURIComponent(username)}`;

  return {
    session: () => request('GET', 'session'),
    login: (username, password) => request('POST', 'session', { json: { username, password } }),
    logout: () => request('DELETE', 'session'),
    changePassword: (currentPassword, newPassword) =>
      request('POST', 'password', { json: { currentPassword, newPassword } }),
    content: () => request('GET', 'content'),
    reelCover: (code, signal) => request('POST', 'reel-cover', { json: { code }, image: true, signal }),
    uploadImage: (blob) => request('POST', 'images', { body: blob, contentType: blob.type || 'application/octet-stream' }),
    uploadPdf: (blob) => request('POST', 'documents', { body: blob, contentType: 'application/pdf' }),
    publish: ({ content, baseCommit, images }) => request('POST', 'publish', { json: { content, baseCommit, images } }),
    deployStatus: (commit) => request('GET', `publish/${commit}`),
    history: () => request('GET', 'history'),
    historyContent: (commit) => request('GET', `history/${commit}`),
    users: () => request('GET', 'users'),
    createUser: ({ username, name, role }) => request('POST', 'users', { json: { username, name, role } }),
    deleteUser: (username) => request('DELETE', user(username)),
    resetPassword: (username) => request('POST', user(username), { json: { action: 'resetPassword' } })
  };
}
