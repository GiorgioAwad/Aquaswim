/*
  Formulario generado desde el esquema. Cada control tiene el id
  "campo-<ruta>", la misma ruta que usa validateContent, así el panel puede
  llevar a la persona al primer campo con error.
*/
import { useState } from 'preact/hooks';
import { pathKey } from '../lib/paths.js';
import { errorsUnder } from '../lib/content-tools.js';
import { Issues, ErrorBadge } from './Issues.jsx';
import { ImageField } from './ImageField.jsx';
import { Icon } from './Icon.jsx';

const fieldId = (path) => `campo-${pathKey(path)}`;

export function Fields({ fields, path, value, ctx }) {
  return fields.map((field) => (
    <Field key={field.key} field={field} path={[...path, field.key]} value={value?.[field.key]} ctx={ctx} />
  ));
}

function Field({ field, path, value, ctx }) {
  const id = fieldId(path);
  const issue = ctx.issues.get(pathKey(path));
  const set = (next) => ctx.dispatch({ type: 'edit', path, value: next });
  switch (field.type) {
    case 'text':
    case 'url':
    case 'textarea':
      return <TextField field={field} id={id} value={value ?? ''} issue={issue} onChange={set} />;
    case 'boolean':
      return (
        <div class="field field-check">
          <label>
            <input type="checkbox" id={id} checked={value === true} onChange={(event) => set(event.currentTarget.checked)} />
            {field.label}
          </label>
          <Issues issue={issue} />
        </div>
      );
    case 'icon':
      return (
        <div class="field">
          <label class="field-label" for={id}>{field.label}</label>
          <select id={id} value={value} onChange={(event) => set(event.currentTarget.value)}>
            {Object.entries(field.options).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
          <Issues issue={issue} />
        </div>
      );
    case 'image':
      return (
        <ImageField field={field} id={id} value={value} issue={issue} imageUrls={ctx.imageUrls} onImageAdded={ctx.onImageAdded} onChange={set} />
      );
    case 'group':
      return (
        <fieldset class="group">
          <legend>{field.label}</legend>
          <Issues issue={issue} />
          <Fields fields={field.fields} path={path} value={value} ctx={ctx} />
        </fieldset>
      );
    case 'list':
      return <ListField field={field} path={path} value={value ?? []} issue={issue} ctx={ctx} />;
    default:
      return null;
  }
}

function TextField({ field, id, value, issue, onChange }) {
  const multiline = field.type === 'textarea';
  const Control = multiline ? 'textarea' : 'input';
  const problemsId = `${id}-problemas`;
  const optional = !field.required && !/opcional/i.test(field.label);
  return (
    <div class="field">
      <label class="field-label" for={id}>
        {field.label}
        {optional && <span class="optional"> (opcional)</span>}
      </label>
      <Control
        id={id}
        type={multiline ? undefined : 'text'}
        inputMode={field.type === 'url' ? 'url' : undefined}
        rows={multiline ? 3 : undefined}
        value={value}
        aria-invalid={issue?.errors.length ? 'true' : undefined}
        aria-describedby={issue ? problemsId : undefined}
        onInput={(event) => onChange(event.currentTarget.value)}
      />
      {field.max && <span class="field-count">{value.length}/{field.max}</span>}
      <Issues issue={issue} id={problemsId} />
    </div>
  );
}

function ListField({ field, path, value, issue, ctx }) {
  // Tarjetas abiertas por posición. Una tarjeta con errores siempre se ve abierta.
  const [open, setOpen] = useState(() => new Set());
  const toggle = (index) => setOpen((current) => {
    const next = new Set(current);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    return next;
  });
  const move = (from, to) => {
    ctx.dispatch({ type: 'listMove', path, from, to });
    setOpen((current) => new Set([...current].map((index) => {
      if (index === from) return to;
      if (index === to) return from;
      return index;
    })));
  };
  const remove = (index) => {
    ctx.dispatch({ type: 'listRemove', path, field, index });
    setOpen((current) => new Set([...current].filter((position) => position !== index).map((position) => (position > index ? position - 1 : position))));
  };
  const add = () => {
    ctx.dispatch({ type: 'listAdd', path, field });
    setOpen((current) => new Set(current).add(value.length));
  };

  return (
    <fieldset class="list">
      <legend>{field.label} <span class="list-count">({value.length} de {field.max})</span></legend>
      <Issues issue={issue} />
      {value.map((item, index) => {
        const itemPath = [...path, index];
        const errors = errorsUnder(ctx.issues, itemPath);
        const expanded = open.has(index) || errors > 0;
        const title = String(item?.[field.itemLabel] ?? '').trim() || `Elemento ${index + 1}`;
        return (
          <div class="list-item" key={index}>
            <div class="list-item-header">
              <button class="list-item-title" type="button" aria-expanded={String(expanded)} onClick={() => toggle(index)}>
                {title}
                <ErrorBadge count={errors} />
              </button>
              <button class="icon-button" type="button" aria-label={`Subir ${title}`} disabled={index === 0} onClick={() => move(index, index - 1)}>
                <Icon name="up" />
              </button>
              <button class="icon-button" type="button" aria-label={`Bajar ${title}`} disabled={index === value.length - 1} onClick={() => move(index, index + 1)}>
                <Icon name="down" />
              </button>
              <button class="icon-button" type="button" aria-label={`Eliminar ${title}`} disabled={value.length <= field.min} onClick={() => remove(index)}>
                <Icon name="trash" />
              </button>
            </div>
            {expanded && (
              <div class="list-item-body">
                <Fields fields={field.fields} path={itemPath} value={item} ctx={ctx} />
              </div>
            )}
          </div>
        );
      })}
      {value.length < field.max && (
        <button class="button" type="button" aria-label={`Agregar a ${field.label}`} onClick={add}>
          <Icon name="plus" /> Agregar
        </button>
      )}
    </fieldset>
  );
}
