/*
  Secciones del sitio y grupos de ajustes generales. La portada va siempre
  primero y no se oculta. Las demás se reordenan arrastrando o con las
  flechas, y se ocultan con el ojo. La selección guarda el tipo de sección,
  así sigue en la misma sección después de reordenar.
*/
import { useState } from 'preact/hooks';
import { SETTINGS_FIELDS, sectionDefinition } from '../../../src/content/schema.js';
import { errorsUnder } from '../lib/content-tools.js';
import { ErrorBadge } from './Issues.jsx';
import { Icon } from './Icon.jsx';

export function SectionList({ content, selection, issues, onSelect, dispatch }) {
  const [dragging, setDragging] = useState(null);
  const last = content.sections.length - 1;
  const move = (from, to) => dispatch({ type: 'sectionMove', from, to });

  return (
    <nav aria-label="Secciones del sitio">
      <h2 class="pane-title">Secciones</h2>
      <ol class="sections">
        {content.sections.map((item, index) => {
          const label = sectionDefinition(item.type)?.label ?? String(item.type);
          const fixed = index === 0;
          const selected = selection.kind === 'section' && selection.type === item.type;
          const classes = ['section-row', selected && 'is-selected', !item.visible && 'is-hidden', dragging === index && 'is-dragging']
            .filter(Boolean)
            .join(' ');
          return (
            <li
              key={item.type}
              class={classes}
              draggable={!fixed}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', String(index));
                setDragging(index);
              }}
              onDragOver={(event) => {
                if (dragging !== null && !fixed) event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragging !== null) move(dragging, index);
                setDragging(null);
              }}
              onDragEnd={() => setDragging(null)}
            >
              <button class="section-name" type="button" aria-current={selected ? 'true' : undefined} onClick={() => onSelect({ kind: 'section', type: item.type })}>
                {label}
                <ErrorBadge count={errorsUnder(issues, ['sections', index])} />
              </button>
              {!item.visible && <span class="section-state">Oculta</span>}
              {!fixed && (
                <span class="section-tools">
                  <button class="icon-button" type="button" aria-label={`${item.visible ? 'Ocultar' : 'Mostrar'} ${label}`} onClick={() => dispatch({ type: 'sectionToggle', index })}>
                    <Icon name={item.visible ? 'eye' : 'eyeOff'} />
                  </button>
                  <button class="icon-button" type="button" aria-label={`Subir ${label}`} disabled={index === 1} onClick={() => move(index, index - 1)}>
                    <Icon name="up" />
                  </button>
                  <button class="icon-button" type="button" aria-label={`Bajar ${label}`} disabled={index === last} onClick={() => move(index, index + 1)}>
                    <Icon name="down" />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <h2 class="pane-title">Ajustes generales</h2>
      <ul class="sections">
        {SETTINGS_FIELDS.map((group) => {
          const selected = selection.kind === 'settings' && selection.key === group.key;
          return (
            <li key={group.key} class={`section-row${selected ? ' is-selected' : ''}`}>
              <button class="section-name" type="button" aria-current={selected ? 'true' : undefined} onClick={() => onSelect({ kind: 'settings', key: group.key })}>
                {group.label}
                <ErrorBadge count={errorsUnder(issues, ['settings', group.key])} />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
