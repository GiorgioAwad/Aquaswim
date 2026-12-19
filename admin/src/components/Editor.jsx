/*
  Editor del contenido. Carga lo publicado, recupera el borrador guardado en
  este navegador y lo guarda en cada cambio. Las imágenes elegidas quedan en
  IndexedDB hasta publicarse. Si la sesión vence, pide entrar de nuevo sin
  perder nada.
*/
import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { validateContent } from '../../../src/content/schema.js';
import { editorReducer, initialState, pendingChanges } from '../lib/editor-state.js';
import { indexIssues } from '../lib/content-tools.js';
import { createDraftStore } from '../lib/draft.js';
import { createImageStore } from '../lib/image-store.js';
import { imagePaths } from '../lib/publisher.js';
import { withSession } from '../lib/session.js';
import { ApiError } from '../lib/api.js';
import { TopBar } from './TopBar.jsx';
import { Dialog } from './Dialog.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { LoginForm } from './LoginForm.jsx';
import { PasswordForm } from './PasswordForm.jsx';
import { SectionList } from './SectionList.jsx';
import { SectionForm } from './SectionForm.jsx';
import { PreviewPane } from './PreviewPane.jsx';

const drafts = createDraftStore(window.localStorage);
const imageStore = createImageStore();

export function Editor({ api, user, onLogout }) {
  const [state, dispatch] = useReducer(editorReducer, initialState);
  const [loadError, setLoadError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');
  const [relogin, setRelogin] = useState(null);
  const [selection, setSelection] = useState({ kind: 'section', type: 'hero' });
  const [imageUrls, setImageUrls] = useState({});
  const [tab, setTab] = useState('edit');
  const [mobilePane, setMobilePane] = useState('list');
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

  // Las imágenes pendientes de este navegador se muestran con direcciones blob:.
  useEffect(() => {
    (async () => {
      const urls = {};
      for (const path of await imageStore.keys()) urls[path] = URL.createObjectURL(await imageStore.get(path));
      setImageUrls((current) => ({ ...urls, ...current }));
    })().catch(() => {
      // Sin IndexedDB las fotos nuevas no se pueden guardar: el campo de imagen lo avisa al elegir una.
    });
  }, []);

  const changes = useMemo(() => (state.draft ? pendingChanges(state) : 0), [state]);
  const validation = useMemo(
    () => (state.draft ? validateContent(state.draft) : { errors: [], warnings: [] }),
    [state.draft]
  );
  const issues = useMemo(() => indexIssues(validation), [validation]);

  useEffect(() => {
    if (!state.draft) return;
    if (changes > 0) drafts.save({ content: state.draft, baseCommit: state.baseCommit });
    else drafts.clear();
  }, [state, changes]);

  const addImage = async (path, blob) => {
    await imageStore.put(path, blob);
    setImageUrls((urls) => (urls[path] ? urls : { ...urls, [path]: URL.createObjectURL(blob) }));
  };

  // Deja en el navegador solo las imágenes pendientes que siguen haciendo falta.
  const keepImages = async (keep) => {
    await imageStore.prune(keep);
    setImageUrls((urls) => {
      const next = {};
      for (const [path, url] of Object.entries(urls)) {
        if (keep.has(path)) next[path] = url;
        else URL.revokeObjectURL(url);
      }
      return next;
    });
  };

  // Elegir algo abre su formulario; en el celular, también cambia de pestaña.
  const select = (next) => {
    setSelection(next);
    setTab('edit');
    setMobilePane('form');
  };
  const pick = (target) => {
    if (target.kind === 'settings') return select(target);
    const type = state.draft.sections[target.index]?.type;
    if (type) select({ kind: 'section', type });
    return undefined;
  };

  const discard = () => {
    dispatch({ type: 'discard' });
    keepImages(imagePaths(state.published.content)).catch(() => {});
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

  const focused = selection.kind === 'section' ? state.draft.sections.findIndex((item) => item.type === selection.type) : -1;
  const focusIndex = focused >= 0 ? focused : null;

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
      <div class="mobile-tabs" role="tablist" aria-label="Modo">
        <button class={`button${tab === 'edit' ? ' is-active' : ''}`} type="button" role="tab" aria-selected={String(tab === 'edit')} onClick={() => setTab('edit')}>
          Editar
        </button>
        <button class={`button${tab === 'preview' ? ' is-active' : ''}`} type="button" role="tab" aria-selected={String(tab === 'preview')} onClick={() => setTab('preview')}>
          Vista previa
        </button>
      </div>
      <div class="workspace" data-tab={tab} data-mobile-pane={mobilePane}>
        <aside class="pane pane-sections">
          <SectionList content={state.draft} selection={selection} issues={issues} onSelect={select} dispatch={dispatch} />
        </aside>
        <main class="pane pane-form">
          <SectionForm
            content={state.draft}
            selection={selection}
            issues={issues}
            dispatch={dispatch}
            imageUrls={imageUrls}
            onImageAdded={addImage}
            onBack={() => setMobilePane('list')}
          />
        </main>
        <section class="pane pane-preview" aria-label="Vista previa">
          <PreviewPane content={state.draft} imageUrls={imageUrls} focusIndex={focusIndex} onPick={pick} />
        </section>
      </div>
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
