/* Textos con formato que muestra el panel. */

const DATE = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const formatDate = (iso) => DATE.format(new Date(iso));

export const changesLabel = (count) => {
  if (count === 0) return 'Todo publicado';
  return count === 1 ? '1 cambio sin publicar' : `${count} cambios sin publicar`;
};

export const draftFileName = (date = new Date()) => `borrador-aquaswim-${date.toISOString().slice(0, 10)}.json`;
