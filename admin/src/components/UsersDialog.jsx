/*
  Gestión de usuarios (solo administradores). Al crear un usuario o darle
  una contraseña nueva, la contraseña temporal se muestra una sola vez. La
  persona la cambia al entrar. Nadie puede eliminarse ni reiniciarse a sí mismo.
*/
import { useEffect, useState } from 'preact/hooks';
import { Dialog } from './Dialog.jsx';

const ROLE_LABELS = { admin: 'Administrador', editor: 'Editor' };
const EMPTY_FORM = { username: '', name: '', role: 'editor' };

export function UsersDialog({ api, call, currentUser, onClose }) {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [secret, setSecret] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = () => call(() => api.users())
    .then((result) => setUsers(result.users))
    .catch((failure) => setError(failure.message));
  useEffect(() => { load(); }, []);

  const run = async (work) => {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  const create = (event) => {
    event.preventDefault();
    run(async () => {
      const { user, temporaryPassword } = await call(() => api.createUser(form));
      setSecret({ name: user.name, password: temporaryPassword });
      setForm(EMPTY_FORM);
      await load();
    });
  };

  // Eliminar y crear una contraseña nueva piden un segundo clic para confirmar.
  const act = (user, action) => {
    if (confirming?.username !== user.username || confirming.action !== action) {
      setConfirming({ username: user.username, action });
      return;
    }
    setConfirming(null);
    run(async () => {
      if (action === 'reset') {
        const { temporaryPassword } = await call(() => api.resetPassword(user.username));
        setSecret({ name: user.name, password: temporaryPassword });
      } else {
        await call(() => api.deleteUser(user.username));
        setSecret(null);
        await load();
      }
    });
  };

  return (
    <Dialog title="Usuarios" onClose={onClose} wide>
      {secret && (
        <div class="alert alert-success" role="status">
          <p>Contraseña temporal de {secret.name}. Compártela por un medio privado: deberá cambiarla al entrar. No se vuelve a mostrar.</p>
          <p class="temp-password">{secret.password}</p>
        </div>
      )}
      {error && <p class="alert alert-error" role="alert">{error}</p>}
      {!users && !error && <p>Cargando…</p>}
      {users && (
        <ul class="users">
          {users.map((item) => {
            const self = item.username === currentUser.username;
            const asking = confirming?.username === item.username ? confirming.action : null;
            return (
              <li class="user-item" key={item.username}>
                <div>
                  <strong>{item.name}</strong>
                  <p class="user-meta">
                    {item.username} · {ROLE_LABELS[item.role]}
                    {item.mustChangePassword ? ' · Debe cambiar su contraseña' : ''}
                    {self ? ' · Tú' : ''}
                  </p>
                  {asking === 'reset' && <p class="field-warning">Se creará una contraseña temporal nueva para {item.name}. La actual dejará de funcionar.</p>}
                  {asking === 'delete' && <p class="field-warning">{item.name} ya no podrá entrar al panel.</p>}
                </div>
                {!self && (
                  <div class="dialog-actions">
                    <button class="button" type="button" disabled={busy} onClick={() => act(item, 'reset')}>
                      {asking === 'reset' ? 'Sí, crear contraseña' : 'Nueva contraseña'}
                    </button>
                    <button class="button button-danger" type="button" disabled={busy} onClick={() => act(item, 'delete')}>
                      {asking === 'delete' ? 'Sí, eliminar' : 'Eliminar'}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <form class="stack user-form" onSubmit={create}>
        <h3>Nuevo usuario</h3>
        <div class="field">
          <label class="field-label" for="nuevo-usuario">Usuario</label>
          <input id="nuevo-usuario" autocomplete="off" required value={form.username} onInput={(event) => setForm({ ...form, username: event.currentTarget.value })} />
          <span class="field-hint">De 3 a 32 caracteres: letras minúsculas, números, punto, guion o guion bajo.</span>
        </div>
        <div class="field">
          <label class="field-label" for="nuevo-nombre">Nombre</label>
          <input id="nuevo-nombre" autocomplete="off" required maxLength={60} value={form.name} onInput={(event) => setForm({ ...form, name: event.currentTarget.value })} />
        </div>
        <div class="field">
          <label class="field-label" for="nuevo-rol">Rol</label>
          <select id="nuevo-rol" value={form.role} onChange={(event) => setForm({ ...form, role: event.currentTarget.value })}>
            <option value="editor">Editor: edita y publica</option>
            <option value="admin">Administrador: además maneja los usuarios</option>
          </select>
        </div>
        <button class="button button-primary" type="submit" disabled={busy}>Crear usuario</button>
      </form>
    </Dialog>
  );
}
