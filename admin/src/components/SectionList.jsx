/*
  Secciones del sitio y grupos de ajustes generales. La portada va siempre
  primero y no se oculta. Las demás se reordenan arrastrando o con las
  flechas, y se ocultan con el ojo. La selección guarda el tipo de sección,
  así sigue en la misma sección después de reordenar.
*/
import { useEffect, useRef, useState } from 'preact/hooks';
import { SETTINGS_FIELDS, sectionLabel, isCustom } from '../../../src/content/schema.js';
import { errorsUnder } from '../lib/content-tools.js';
import { ErrorBadge } from './Issues.jsx';
import { Icon } from './Icon.jsx';

export function SectionList({ content, selection, issues, onSelect, dispatch, onAdd, changed }) {
  const [dragging, setDragging] = useState(null);
  const [ordering, setOrdering] = useState(false);
  const nav = useRef(null);
  const position = content.sections.findIndex((item) => item.type === selection.type);
  useEffect(() => {
    nav.current?.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' });
  }, [selection, position]);
  const last = content.sections.length - 1;
  const move = (from, to) => dispatch({ type: 'sectionMove', from, to });

  return (
    <nav ref={nav} aria-label="Secciones del sitio">
      <div class="nav-heading">
        <h2 class="pane-title">Secciones</h2>
        <button class="sort-action" type="button" aria-pressed={String(ordering)} onClick={() => setOrdering(!ordering)}>
          <Icon name={ordering ? 'check' : 'order'} />{ordering ? 'Listo' : 'Ordenar'}
        </button>
      </div>
      {ordering && <p class="order-help">Arrastra o usa las flechas. La portada siempre va primero.</p>}
      <ol class="sections">
        {content.sections.map((item, index) => {
          const label = sectionLabel(item);
          const fixed = index === 0;
          const selected = selection.kind === 'section' && selection.type === item.type;
          const classes = ['section-row', selected && 'is-selected', !item.visible && 'is-hidden', dragging === index && 'is-dragging']
            .filter(Boolean)
            .join(' ');
          return (
            <li
              key={item.type}
              class={classes}
              draggable={ordering && !fixed}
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
              <button class="section-name" type="button" aria-label={label} aria-current={selected ? 'true' : undefined} onClick={() => onSelect({ kind: 'section', type: item.type })}>
                <Icon name={isCustom(item.type) ? 'resources' : item.type} />
                <span>{label}</span>
                {changed.has(item.type) && <i class="changed" aria-hidden="true" title="Cambios sin publicar" />}
                <ErrorBadge count={errorsUnder(issues, ['sections', index])} />
              </button>
              {!fixed && (
                <span class="section-tools">
                  {!ordering && <button class="icon-button" type="button" title={item.visible ? 'Ocultar sección' : 'Mostrar sección'} aria-label={`${item.visible ? 'Ocultar' : 'Mostrar'} ${label}`} onClick={() => dispatch({ type: 'sectionToggle', index })}>
                    <Icon name={item.visible ? 'eye' : 'eyeOff'} />
                  </button>}
                  {ordering && <>
                  <button class="icon-button" type="button" aria-label={`Subir ${label}`} disabled={index === 1} onClick={() => move(index, index - 1)}>
                    <Icon name="up" />
                  </button>
                  <button class="icon-button" type="button" aria-label={`Bajar ${label}`} disabled={index === last} onClick={() => move(index, index + 1)}>
                    <Icon name="down" />
                  </button>
                  </>}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <button class="button new-section" type="button" onClick={onAdd}><Icon name="plus" />Agregar sección</button>
      <h2 class="pane-title">Ajustes generales</h2>
      <ul class="sections">
        {SETTINGS_FIELDS.map((group) => {
          const selected = selection.kind === 'settings' && selection.key === group.key;
          return (
            <li key={group.key} class={`section-row${selected ? ' is-selected' : ''}`}>
              <button class="section-name" type="button" aria-label={group.label} aria-current={selected ? 'true' : undefined} onClick={() => onSelect({ kind: 'settings', key: group.key })}>
                <Icon name={group.key} /><span>{group.label}</span>
                {changed.has(group.key) && <i class="changed" aria-hidden="true" title="Cambios sin publicar" />}
                <ErrorBadge count={errorsUnder(issues, ['settings', group.key])} />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
