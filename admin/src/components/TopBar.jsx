import { useState } from 'preact/hooks';
import { changesLabel } from '../lib/format.js';

const errorsText = (count) => (count === 1
  ? 'Hay 1 error que corregir antes de publicar.'
  : `Hay ${count} errores que corregir antes de publicar.`);

export function TopBar({ user, changes, errors, publishing = false, onDiscard, onHistory, onPublish, onShowErrors, onChangePassword, onUsers, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header class="topbar">
      <strong class="topbar-brand">Aquaswim</strong>
      <p class={`topbar-status${changes ? ' has-changes' : ''}`}>{changesLabel(changes)}</p>
      <div class="topbar-actions">
        <button class="button button-ghost" type="button" disabled={!changes || publishing} onClick={onDiscard}>Descartar cambios</button>
        {onHistory && <button class="button button-ghost" type="button" disabled={publishing} onClick={onHistory}>Historial</button>}
        {onPublish && (
          <button class="button button-primary" type="button" disabled={!changes || errors > 0 || publishing} onClick={onPublish}>
            {publishing ? 'Publicando…' : 'Publicar'}
          </button>
        )}
        <div class="menu">
          <button class="button button-ghost" type="button" aria-expanded={String(menuOpen)} onClick={() => setMenuOpen(!menuOpen)}>{user.name} ▾</button>
          {menuOpen && (
            <div class="menu-list" role="menu" onClick={() => setMenuOpen(false)}>
              <button type="button" role="menuitem" onClick={onChangePassword}>Cambiar contraseña</button>
              {user.role === 'admin' && onUsers && <button type="button" role="menuitem" onClick={onUsers}>Usuarios</button>}
              <button type="button" role="menuitem" onClick={onLogout}>Cerrar sesión</button>
            </div>
          )}
        </div>
      </div>
      {errors > 0 && (
        <p class="topbar-errors">
          {errorsText(errors)}
          {onShowErrors && <> <button class="button-link" type="button" onClick={onShowErrors}>Ir al primero</button></>}
        </p>
      )}
    </header>
  );
}
