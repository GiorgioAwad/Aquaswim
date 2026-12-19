/*
  Editor del contenido: lista de secciones, formulario, vista previa y
  publicación. Carga lo publicado, recupera el borrador guardado en este
  navegador y lo guarda en cada cambio. Las imágenes elegidas quedan en
  IndexedDB hasta que la web publicada las tiene. Si la sesión vence, pide
  entrar de nuevo sin perder nada y repite lo que se estaba haciendo.
*/
import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { validateContent } from '../../../src/content/schema.js';
import { editorReducer, initialState, pendingChanges } from '../lib/editor-state.js';
import { indexIssues, selectionFor } from '../lib/content-tools.js';
import { createDraftStore } from '../lib/draft.js';
import { createImageStore } from '../lib/image-store.js';
import { imagePaths, publishDraft, waitForDeploy, describePublishError } from '../lib/publisher.js';
import { draftFileName, formatDate } from '../lib/format.js';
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
import { PublishDialog } from './PublishDialog.jsx';
import { ConflictDialog } from './ConflictDialog.jsx';
import { HistoryDialog } from './HistoryDialog.jsx';
import { UsersDialog } from './UsersDialog.jsx';

const drafts = createDraftStore(window.localStorage);
const imageStore = createImageStore();
const WORKING = new Set(['uploading', 'publishing', 'deploying']);
// Avisos cuando la persona cerró el progreso con «Seguir editando».
const DONE_NOTICE = {
  ready: 'Publicado: los cambios ya están en la web.',
  failed: 'La web no se pudo actualizar con la última publicación. Revisa el historial.',
  timeout: 'La web está tardando en actualizarse. Revisa el historial en unos minutos.'
};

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
  const [publishing, setPublishing] = useState(null);
  const [serverErrors, setServerErrors] = useState([]);
  const [focusPath, setFocusPath] = useState(null);
  const pendingLogin = useRef(null);
  const progressHidden = useRef(false);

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
  const issues = useMemo(
    () => indexIssues({ errors: [...validation.errors, ...serverErrors], warnings: validation.warnings }),
    [validation, serverErrors]
  );

  useEffect(() => {
    if (!state.draft) return;
    if (changes > 0) drafts.save({ content: state.draft, baseCommit: state.baseCommit });
    else drafts.clear();
  }, [state, changes]);

  // Los errores del servidor valen para el borrador que se envió: el siguiente cambio los quita.
  useEffect(() => { setServerErrors([]); }, [state.draft]);

  useEffect(() => {
    if (!focusPath) return;
    const field = document.getElementById(`campo-${focusPath}`);
    field?.scrollIntoView({ block: 'center' });
    field?.focus();
    setFocusPath(null);
  }, [focusPath]);

  const addImage = async (path, blob) => {
    await imageStore.put(path, blob);
    setImageUrls((urls) => (urls[path] ? urls : { ...urls, [path]: URL.createObjectURL(blob) }));
  };

  const forgetUrls = (drop) => setImageUrls((urls) => {
    const next = {};
    for (const [path, url] of Object.entries(urls)) {
      if (drop(path)) URL.revokeObjectURL(url);
      else next[path] = url;
    }
    return next;
  });

  // Deja en el navegador solo las imágenes pendientes que siguen haciendo falta.
  const keepImages = async (keep) => {
    await imageStore.prune(keep);
    forgetUrls((path) => !keep.has(path));
  };

  // Quita del navegador las imágenes que ya se publicaron: la web las sirve desde /uploads.
  const dropImages = async (paths) => {
    for (const path of paths) await imageStore.delete(path);
    forgetUrls((path) => paths.has(path));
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
  const showFirstError = (errors) => {
    const first = errors.find((issue) => selectionFor(state.draft, issue.path));
    if (!first) return;
    select(selectionFor(state.draft, first.path));
    setFocusPath(first.path);
  };

  const discard = () => {
    dispatch({ type: 'discard' });
    keepImages(imagePaths(state.published.content)).catch(() => {});
    setDialog(null);
  };

  const downloadDraft = () => {
    const blob = new Blob([`${JSON.stringify(state.draft, null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: draftFileName() }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const reloadLatest = async () => {
    const { content, commit } = await call(() => api.content());
    dispatch({ type: 'reloaded', content, commit });
    await keepImages(imagePaths(content)).catch(() => {});
    setDialog(null);
    setNotice('Cargaste la versión publicada más reciente.');
  };

  const restore = (content, entry) => {
    dispatch({ type: 'restore', content });
    setDialog(null);
    setNotice(`Se cargó en tu borrador la versión del ${formatDate(entry.date)}. Revísala y publica para volver a ella.`);
  };

  async function publish() {
    const content = state.draft;
    progressHidden.current = false;
    setNotice('');
    setPublishing({ step: 'uploading' });
    let result;
    try {
      result = await call(() => publishDraft({
        api,
        imageStore,
        content,
        baseCommit: state.baseCommit,
        onStep: (step) => setPublishing({ step })
      }));
    } catch (error) {
      const problem = describePublishError(error);
      if (problem.kind === 'conflict') {
        setPublishing(null);
        setDialog('conflict');
      } else if (problem.kind === 'invalid') {
        setPublishing(null);
        setServerErrors(problem.errors);
        setNotice(problem.errors.find((issue) => !issue.path)?.message ?? problem.message);
        showFirstError(problem.errors);
      } else {
        setPublishing({ step: 'error', message: problem.message });
      }
      return;
    }

    dispatch({ type: 'accepted', content, commit: result.commit });
    setPublishing((current) => ({ step: 'deploying', hidden: current?.hidden }));
    let outcome;
    try {
      outcome = await call(() => waitForDeploy({ api, commit: result.commit }));
    } catch {
      outcome = 'timeout';
    }
    if (outcome === 'ready') {
      // Solo se borran las que se acaban de publicar: una foto elegida durante la publicación sigue pendiente.
      await dropImages(imagePaths(content)).catch(() => {});
    }
    if (progressHidden.current) {
      setPublishing(null);
      setNotice(DONE_NOTICE[outcome]);
    } else {
      setPublishing({ step: outcome });
    }
  }

  const hideProgress = () => {
    progressHidden.current = true;
    setPublishing((current) => ({ ...current, hidden: true }));
  };

  const cancelRelogin = () => {
    relogin.reject(new ApiError(401, 'Inicia sesión para continuar.', { code: 'loginCancelled' }));
    setRelogin(null);
  };
  const reloginDialog = relogin && (
    <Dialog title="Tu sesión venció" onClose={cancelRelogin}>
      <p>Vuelve a entrar para continuar. Tus cambios siguen guardados en este navegador.</p>
      <LoginForm api={api} initialUsername={user.username} onLoggedIn={() => { relogin.resolve(); setRelogin(null); }} />
      <button
        class="button button-link"
        type="button"
        onClick={cancelRelogin}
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

  const busy = Boolean(publishing && WORKING.has(publishing.step));
  const allErrors = [...validation.errors, ...serverErrors];
  const focused = selection.kind === 'section' ? state.draft.sections.findIndex((item) => item.type === selection.type) : -1;
  const focusIndex = focused >= 0 ? focused : null;

  return (
    <div class="editor">
      <TopBar
        user={user}
        changes={changes}
        errors={allErrors.length}
        publishing={busy}
        onDiscard={() => setDialog('discard')}
        onHistory={() => setDialog('history')}
        onPublish={publish}
        onShowErrors={() => showFirstError(allErrors)}
        onChangePassword={() => setDialog('password')}
        onUsers={() => setDialog('users')}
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
      {dialog === 'conflict' && <ConflictDialog onDownload={downloadDraft} onReload={reloadLatest} onClose={() => setDialog(null)} />}
      {dialog === 'history' && (
        <HistoryDialog api={api} call={call} hasChanges={changes > 0} onRestore={restore} onClose={() => setDialog(null)} />
      )}
      {dialog === 'users' && <UsersDialog api={api} call={call} currentUser={user} onClose={() => setDialog(null)} />}
      {publishing && !publishing.hidden && (
        <PublishDialog
          publishing={publishing}
          onHide={hideProgress}
          onClose={() => setPublishing(null)}
          onHistory={() => { setPublishing(null); setDialog('history'); }}
        />
      )}
      {reloginDialog}
    </div>
  );
}
