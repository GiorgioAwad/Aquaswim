/** Errores (bloquean la publicación) y advertencias (no bloquean) de un campo. */
export function Issues({ issue, id }) {
  if (!issue || (issue.errors.length === 0 && issue.warnings.length === 0)) return null;
  return (
    <div id={id}>
      {issue.errors.map((message, index) => <p class="field-error" key={`e${index}`}>{message}</p>)}
      {issue.warnings.map((message, index) => <p class="field-warning" key={`w${index}`}>{message}</p>)}
    </div>
  );
}

/** Contador rojo de errores; el texto oculto lo hace entendible para lectores de pantalla. */
export function ErrorBadge({ count }) {
  if (!count) return null;
  return (
    <span class="badge badge-error">
      {count}
      <span class="visually-hidden">{count === 1 ? ' error' : ' errores'}</span>
    </span>
  );
}
