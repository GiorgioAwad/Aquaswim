/* Formulario de la sección o del grupo de ajustes elegido. */
import { SETTINGS_FIELDS, sectionDefinition } from '../../../src/content/schema.js';
import { getIn } from '../lib/paths.js';
import { Fields } from './fields.jsx';
import { Icon } from './Icon.jsx';

function resolve(content, selection) {
  if (selection.kind === 'settings') {
    const group = SETTINGS_FIELDS.find((item) => item.key === selection.key);
    return group ? { title: group.label, fields: group.fields, path: ['settings', group.key], hidden: false } : null;
  }
  const index = content.sections.findIndex((item) => item.type === selection.type);
  const definition = sectionDefinition(selection.type);
  if (index < 0 || !definition) return null;
  return { title: definition.label, fields: definition.fields, path: ['sections', index], hidden: !content.sections[index].visible };
}

export function SectionForm({ content, selection, issues, dispatch, imageUrls, onImageAdded, onBack }) {
  const target = resolve(content, selection);
  if (!target) return <p class="pane-empty">Elige una sección para editarla.</p>;
  const ctx = { issues, dispatch, imageUrls, onImageAdded };
  return (
    <section aria-labelledby="form-title">
      {onBack && (
        <button class="button button-ghost back-to-list" type="button" onClick={onBack}>
          <Icon name="back" /> Volver a las secciones
        </button>
      )}
      <h2 class="form-title" id="form-title">{target.title}</h2>
      {target.hidden && <p class="alert alert-info">Esta sección está oculta: no se ve en la web hasta que la muestres.</p>}
      <Fields fields={target.fields} path={target.path} value={getIn(content, target.path)} ctx={ctx} />
    </section>
  );
}
