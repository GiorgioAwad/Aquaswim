import { useState } from 'preact/hooks';

const PASSWORD_MIN = 10;

export function PasswordForm({ api, onDone }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (next !== repeat) {
      setError('Las dos contraseñas nuevas no coinciden.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { user } = await api.changePassword(current, next);
      onDone(user);
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };

  return (
    <form class="stack" onSubmit={submit}>
      <div class="field">
        <label class="field-label" for="clave-actual">Contraseña actual</label>
        <input id="clave-actual" name="current-password" type="password" autocomplete="current-password" value={current} required onInput={(event) => setCurrent(event.currentTarget.value)} />
      </div>
      <div class="field">
        <label class="field-label" for="clave-nueva">Contraseña nueva</label>
        <input id="clave-nueva" name="new-password" type="password" autocomplete="new-password" minLength={PASSWORD_MIN} value={next} required onInput={(event) => setNext(event.currentTarget.value)} />
        <span class="field-hint">Al menos {PASSWORD_MIN} caracteres.</span>
      </div>
      <div class="field">
        <label class="field-label" for="clave-repetida">Repite la contraseña nueva</label>
        <input id="clave-repetida" name="repeat-password" type="password" autocomplete="new-password" value={repeat} required onInput={(event) => setRepeat(event.currentTarget.value)} />
      </div>
      {error && <p class="alert alert-error" role="alert">{error}</p>}
      <button class="button button-primary" type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contraseña'}</button>
    </form>
  );
}
