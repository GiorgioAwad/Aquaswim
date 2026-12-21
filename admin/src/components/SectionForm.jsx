import { SETTINGS_FIELDS, sectionDefinition, sectionFields, sectionLabel, isCustom } from '../../../src/content/schema.js';
import { piecesFor, sectionOnlyFields } from '../../../src/content/pieces.js';
import { getIn } from '../lib/paths.js';
import { Fields } from './fields.jsx';
import { Icon } from './Icon.jsx';
import { PieceList } from './PieceList.jsx';

const descriptions = {
  hero: 'Edita lo primero que ven las personas al entrar a la web.',
  reels: 'Abre un video para cambiar su enlace o su portada.',
  stats: 'Actualiza las cuatro cifras que aparecen debajo de la portada.',
  programs: 'Edita cada programa, su foto y el enlace de inscripción.',
  signup: 'Los formularios de inscripción se eligen en Programas.',
  seo: 'Define cómo aparece la web en buscadores y al compartirla.',
  social: 'Deja un enlace vacío para quitar esa red del pie de página.',
  organization: 'Estos datos ayudan a los buscadores a identificar a Aquaswim.',
  contact: 'Configura el teléfono y el mensaje que se abre en WhatsApp.'
};

export function SectionForm({ content, selection, onBack, onRemove, ...ctx }) {
  const { type, key } = selection;
  const settings = selection.kind === 'settings';
  const index = content.sections.findIndex((item) => item.type === type);
  const target = settings ? SETTINGS_FIELDS.find((item) => item.key === key) : sectionDefinition(type);
  const path = settings ? ['settings', key] : ['sections', index];
  const value = getIn(content, path);
  if (!value || !target) return <p class="pane-empty">Elige una sección para editarla.</p>;
  const all = settings ? target.fields : sectionFields(value);
  // «Ajustes de la sección»: lo que no es de ninguna pieza (menú, imagen de fondo…).
  const inPieces = new Set(piecesFor(type).flatMap((piece) => piece.fields));
  const only = new Set(sectionOnlyFields(type));
  const fields = settings ? all : all.filter((field) => only.has(field.key) || !inPieces.has(field.key));
  const description = descriptions[type ?? key];
  return (
    <section aria-labelledby="form-title">
      <button class="button button-ghost back-to-list" type="button" onClick={onBack}>
        <Icon name="back" /> Volver a las secciones
      </button>
      <div class="form-heading">
        <h2 class="form-title" id="form-title">{settings ? target.label : sectionLabel(value)}</h2>
        {!settings && (index === 0 ? <span class="fixed-section">Siempre visible</span> :
          <button class="visibility" type="button" aria-pressed={String(value.visible)}
            title={value.visible ? 'Ocultar sección' : 'Mostrar sección'}
            onClick={() => ctx.dispatch({ type: 'sectionToggle', index })}>
            <Icon name={value.visible ? 'eye' : 'eyeOff'} />{value.visible ? 'Visible' : 'Oculta'}
          </button>)}
      </div>
      {description && <p class="form-description">{description}</p>}
      {!settings && !value.visible && <p class="alert alert-info">Esta sección está oculta en tu borrador. Pulsa «Oculta» para volver a mostrarla.</p>}
      {settings ? <Fields fields={fields} path={path} value={value} ctx={ctx} /> : (
        <>
          {/* Primero lo que se mueve y se edita; los ajustes de toda la sección van al final. */}
          <PieceList index={index} section={value} selection={selection} ctx={ctx} />
          {fields.length ? (
            <fieldset class="group section-settings">
              <legend>Ajustes de la sección</legend>
              <Fields fields={fields} path={path} value={value} ctx={ctx} />
            </fieldset>
          ) : null}
        </>
      )}
      {isCustom(type) && <button class="button remove" type="button" onClick={onRemove}><Icon name="trash" />Eliminar sección</button>}
    </section>
  );
}
