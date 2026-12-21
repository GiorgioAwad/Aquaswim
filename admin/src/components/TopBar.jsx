import { useEffect, useRef, useState } from 'preact/hooks';
import { changesLabel } from '../lib/format.js';
import { Icon } from './Icon.jsx';

export function TopBar({ user, changes, errors, publishing, deployNotice, saved, canUndo, onUndo, onReview, onDiscard, onHistory, onPublish, onShowErrors, onChangePassword, onUsers, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef(null);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event) => {
      if (!menu.current?.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [menuOpen]);

  return (
    <header class="topbar">
      <div class="topbar-brand"><img src="/logo.png" alt="" />Aquaswim</div>
      <button type="button" class={`topbar-status${changes ? ' has-changes' : ''}`} onClick={changes ? onReview : onHistory} disabled={!changes && !deployNotice}>
        <Icon name={changes ? 'resources' : deployNotice || publishing ? 'history' : 'check'} />
        <span aria-live="polite">{!changes && publishing ? 'Actualizando la web…' : !changes && deployNotice ? deployNotice : changesLabel(changes)}
          {changes > 0 && <small>{saved ? 'Borrador local guardado' : 'Sin guardar'}</small>}
        </span>
        {changes > 0 && <Icon name="down" />}
      </button>
      <div class="topbar-actions">
        <button class="button button-ghost topbar-undo" type="button" aria-label="Deshacer último cambio" title="Deshacer último cambio" disabled={!canUndo || publishing} onClick={onUndo}>
          <Icon name="undo" /><span>Deshacer</span>
        </button>
        <button class="button button-ghost" type="button" aria-label="Descartar cambios" title="Descartar cambios" disabled={!changes || publishing} onClick={onDiscard}>
          <Icon name="trash" /><span>Descartar</span>
        </button>
        <button class="button button-ghost" type="button" title="Historial" aria-label="Historial" disabled={publishing} onClick={onHistory}>
          <Icon name="history" /><span>Historial</span>
        </button>
        <button class="button button-primary" type="button" disabled={!changes || errors > 0 || publishing} onClick={onPublish}>
          <Icon name="publish" />{publishing ? 'Publicando…' : 'Publicar'}
        </button>
        <div class="menu" ref={menu} onKeyDown={(event) => {
          if (event.key === 'Escape') { setMenuOpen(false); menu.current.firstElementChild.focus(); }
        }}>
          <button class="button button-ghost" type="button" aria-label={user.name} aria-expanded={String(menuOpen)} onClick={() => setMenuOpen(!menuOpen)}>
            <span class="avatar">{user.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}</span><Icon name="down" />
          </button>
          {menuOpen && (
            <div class="menu-list" role="menu" onClick={() => setMenuOpen(false)}>
              <strong>{user.name}</strong>
              <button type="button" role="menuitem" onClick={onChangePassword}>Cambiar contraseña</button>
              {user.role === 'admin' && <button type="button" role="menuitem" onClick={onUsers}>Usuarios</button>}
              <button type="button" role="menuitem" onClick={onLogout}>Cerrar sesión</button>
            </div>
          )}
        </div>
      </div>
      {errors > 0 && (
        <p class="topbar-errors" role="status">
          {errors === 1 ? 'Hay 1 error que corregir antes de publicar.' : `Hay ${errors} errores que corregir antes de publicar.`}
          {' '}<button class="button-link" type="button" onClick={onShowErrors}>Ir al primero</button>
        </p>
      )}
    </header>
  );
}
