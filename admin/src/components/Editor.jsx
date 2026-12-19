/*
  Editor del contenido. Carga lo publicado, recupera el borrador guardado en
  este navegador y lo guarda en cada cambio. Si la sesión vence, pide entrar
  de nuevo sin perder nada.
*/
import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { validateContent } from '../../../src/content/schema.js';
import { editorReducer, initialState, pendingChanges } from '../lib/editor-state.js';
import { createDraftStore } from '../lib/draft.js';
import { withSession } from '../lib/session.js';
import { ApiError } from '../lib/api.js';
import { TopBar } from './TopBar.jsx';
import { Dialog } from './Dialog.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { LoginForm } from './LoginForm.jsx';
import { PasswordForm } from './PasswordForm.jsx';

const drafts = createDraftStore(window.localStorage);

export function Editor({ api, user, onLogout }) {
  const [state, dispatch] = useReducer(editorReducer, initialState);
  const [loadError, setLoadError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [relogin, setRelogin] = useState(null);
  const pendingLogin = useRef(null);

  // Si varias peticiones vencen a la vez, todas esperan el mismo reingreso.
  const askLogin = () => {
    pendingLogin.current ??= new Promise((resolve, reject) => setRelogin({ resolve, reject }))
      .finally(() => { pendingLogin.current = null; });
    return pendingLogin.current;
  };
  const call = (action) => withSession(action, askLogin);

  async function load() {
    setLoadError('');
    try {
      const { content, commit } = await call(() => api.content());
      dispatch({ type: 'loaded', content, commit, stored: drafts.load() });
    } catch (error) {
      setLoadError(error.message);
    }
  }
  useEffect(() => { load(); }, []);

  const changes = useMemo(() => (state.draft ? pendingChanges(state) : 0), [state]);
  const validation = useMemo(
    () => (state.draft ? validateContent(state.draft) : { errors: [], warnings: [] }),
    [state.draft]
  );

  useEffect(() => {
    if (!state.draft) return;
    if (changes > 0) drafts.save({ content: state.draft, baseCommit: state.baseCommit });
    else drafts.clear();
  }, [state, changes]);

  const discard = () => {
    dispatch({ type: 'discard' });
    setDialog(null);
  };

  const reloginDialog = relogin && (
    <Dialog title="Tu sesión venció">
      <p>Vuelve a entrar para continuar. Tus cambios siguen guardados en este navegador.</p>
      <LoginForm api={api} initialUsername={user.username} onLoggedIn={() => { relogin.resolve(); setRelogin(null); }} />
      <button
        class="button button-link"
        type="button"
        onClick={() => {
          relogin.reject(new ApiError(401, 'Inicia sesión para continuar.', { code: 'loginCancelled' }));
          setRelogin(null);
        }}
      >
        Cancelar
      </button>
    </Dialog>
  );

  if (loadError || !state.draft) {
    return (
      <div class="screen-message">
        {loadError
          ? <><p>{loadError}</p><button class="button" type="button" onClick={load}>Reintentar</button></>
          : <p>Cargando el contenido…</p>}
        {reloginDialog}
      </div>
    );
  }

  return (
    <div class="editor">
      <TopBar
        user={user}
        changes={changes}
        errors={validation.errors.length}
        onDiscard={() => setDialog('discard')}
        onChangePassword={() => setDialog('password')}
        onLogout={onLogout}
      />
      {notice && <p class="notice" role="status">{notice} <button class="button-link" type="button" onClick={() => setNotice('')}>Cerrar</button></p>}
      <main class="workspace">
        <p class="pane-empty">Las secciones y el formulario llegan en el siguiente paso.</p>
      </main>
      {dialog === 'discard' && (
        <ConfirmDialog
          title="Descartar cambios"
          message="Se borrarán todos los cambios sin publicar y volverás a la versión que está en la web."
          confirmLabel="Descartar cambios"
          danger
          onConfirm={discard}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog === 'password' && (
        <Dialog title="Cambiar contraseña" onClose={() => setDialog(null)}>
          <PasswordForm api={api} onDone={() => { setDialog(null); setNotice('Tu contraseña se cambió.'); }} />
        </Dialog>
      )}
      {reloginDialog}
    </div>
  );
}
