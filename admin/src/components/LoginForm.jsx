import { useState } from 'preact/hooks';

export function LoginForm({ api, onLoggedIn, initialUsername = '' }) {
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { user } = await api.login(username, password);
      onLoggedIn(user);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <form class="stack" onSubmit={submit}>
      <label class="field">
        <span class="field-label">Usuario</span>
        <input name="username" autocomplete="username" value={username} required onInput={(event) => setUsername(event.currentTarget.value)} />
      </label>
      <label class="field">
        <span class="field-label">Contraseña</span>
        <input name="password" type="password" autocomplete="current-password" value={password} required onInput={(event) => setPassword(event.currentTarget.value)} />
      </label>
      {error && <p class="alert alert-error" role="alert">{error}</p>}
      <button class="button button-primary" type="submit" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}
