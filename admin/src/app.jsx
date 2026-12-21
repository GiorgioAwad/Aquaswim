/*
  Arranque del panel: averigua si hay sesión y muestra el inicio de sesión,
  el cambio de contraseña obligatorio o el editor.
*/
import { useEffect, useState } from 'preact/hooks';
import { createApi } from './lib/api.js';
import { LoginForm } from './components/LoginForm.jsx';
import { PasswordForm } from './components/PasswordForm.jsx';
import { Editor } from './components/Editor.jsx';

const api = createApi({ fetch: (...args) => window.fetch(...args) });

export function App() {
  const [screen, setScreen] = useState({ name: 'loading' });

  const showUser = (user) => setScreen(user.mustChangePassword ? { name: 'password', user } : { name: 'editor', user });

  useEffect(() => {
    api.session()
      .then(({ user }) => showUser(user))
      .catch((error) => setScreen(error.status === 401 ? { name: 'login' } : { name: 'error', message: error.message }));
  }, []);

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // Si no hay conexión, la sesión vence sola; se vuelve igual al inicio.
    }
    setScreen({ name: 'login' });
  };

  if (screen.name === 'loading') return <p class="screen-message">Cargando el panel…</p>;
  if (screen.name === 'error') {
    return (
      <div class="screen-message">
        <p>{screen.message}</p>
        <button class="button" type="button" onClick={() => window.location.reload()}>Reintentar</button>
      </div>
    );
  }
  if (screen.name === 'login') {
    return (
      <main class="auth">
        <div class="auth-card">
          <div class="auth-brand"><img src="/logo.png" alt="" />Aquaswim</div>
          <h1>Accede al editor web</h1>
          <LoginForm api={api} onLoggedIn={showUser} />
        </div>
      </main>
    );
  }
  if (screen.name === 'password') {
    return (
      <main class="auth">
        <div class="auth-card">
          <h1>Crea tu contraseña</h1>
          <p>Antes de empezar, cambia la contraseña temporal por una tuya.</p>
          <PasswordForm api={api} onDone={showUser} />
          <button class="button-link" type="button" onClick={logout}>Cerrar sesión</button>
        </div>
      </main>
    );
  }
  return <Editor api={api} user={screen.user} onLogout={logout} />;
}
