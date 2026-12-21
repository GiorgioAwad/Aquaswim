/*
  Formulario generado desde el esquema. Cada control tiene el id
  "campo-<ruta>", la misma ruta que usa validateContent, así el panel puede
  llevar a la persona al primer campo con error.
*/
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { pathKey } from '../lib/paths.js';
import { errorsUnder } from '../lib/content-tools.js';
import { Issues, ErrorBadge } from './Issues.jsx';
import { ImageField } from './ImageField.jsx';
import { PdfPicker } from './PdfPicker.jsx';
import { Icon } from './Icon.jsx';
import { ReelCover } from './ReelCover.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';

const fieldId = (path) => `campo-${pathKey(path)}`;

export function Fields({ fields, path, value, ctx }) {
  return fields.map((field) => (
    <Field key={field.key} field={field} path={[...path, field.key]} value={value?.[field.key]} ctx={ctx} />
  ));
}

function Field({ field, path, value, ctx }) {
  const id = fieldId(path);
  const issue = ctx.issues.get(pathKey(path));
  const set = (next, undoGroup) => ctx.dispatch({ type: 'edit', path, value: next, undoGroup });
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
    case 'pdf':
      return (
        <div class="field">
          <span class="field-label">{field.label}</span>
          <PdfPicker id={id} value={value} issue={issue} onFileAdded={ctx.onImageAdded}
            onPick={(file) => set(file)} url={value && (ctx.imageUrls[value] ?? value)} />
        </div>
      );
    case 'group':
      return (
        <fieldset class="group">
          <legend>{field.key === 'nav' ? 'Navegación' : field.label}</legend>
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
  const undoGroup = useRef(null);
  const multiline = field.type === 'textarea';
  const Control = multiline ? 'textarea' : 'input';
  const problemsId = `${id}-problemas`;
  const optional = !field.required && !/opcional/i.test(field.label);
  return (
    <div class="field text-field">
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
        onFocus={() => { undoGroup.current = {}; }}
        onInput={(event) => onChange(event.currentTarget.value, undoGroup.current)}
      />
      <span class="field-count">{field.max && `${value.length}/${field.max}`}</span>
      <Issues issue={issue} id={problemsId} />
    </div>
  );
}

function ListField({ field, path, value, issue, ctx }) {
  const [deleting, setDeleting] = useState(null);
  const reel = field.fields.some((item) => item.key === 'code');
  const keys = useRef([]);
  const nextKey = useRef(0);
  while (keys.current.length < value.length) keys.current.push(nextKey.current++);
  // Se pueden plegar también las tarjetas incompletas. «Ir al primero»
  // y un clic en la vista previa vuelven a abrir el elemento solicitado.
  const [open, setOpen] = useState(() => new Set(value.flatMap((_, index) =>
    errorsUnder(ctx.issues, [...path, index]) ? [index] : [])));
  const prefix = pathKey(path) + '.';
  const requested = ctx.focusPath?.startsWith(prefix) ? Number(ctx.focusPath.slice(prefix.length).split('.')[0]) : null;
  useLayoutEffect(() => {
    if (requested !== null) setOpen((current) => new Set(current).add(requested));
  }, [requested]);
  const toggle = (index) => setOpen((current) => {
    const next = new Set(current);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    return next;
  });
  const move = (from, to) => {
    [keys.current[from], keys.current[to]] = [keys.current[to], keys.current[from]];
    ctx.dispatch({ type: 'listMove', path, from, to });
    setOpen((current) => new Set([...current].map((index) => {
      if (index === from) return to;
      if (index === to) return from;
      return index;
    })));
  };
  const remove = (index) => {
    keys.current.splice(index, 1);
    setDeleting(null);
    ctx.dispatch({ type: 'listRemove', path, field, index });
    setOpen((current) => new Set([...current].filter((position) => position !== index).map((position) => (position > index ? position - 1 : position))));
  };
  const add = () => {
    ctx.dispatch({ type: 'listAdd', path, field });
    setOpen((current) => new Set(current).add(value.length));
    ctx.focusField(pathKey([...path, value.length, field.fields[0].key]));
  };

  return (
    <fieldset class={reel ? 'list reel-list' : 'list'}>
      <legend>{field.label} <span class="list-count">({value.length} de {field.max})</span></legend>
      <Issues issue={issue} />
      {value.length < field.max && (
        <button class="button add-item" type="button" aria-label={reel ? 'Agregar reel' : `Agregar a ${field.label}`} onClick={add}>
          <Icon name="plus" />{reel ? 'Agregar reel' : 'Agregar'}
        </button>
      )}
      {value.length === field.max && field.min !== field.max && <p class="field-hint">Llegaste al máximo de {field.max}. Elimina un elemento para agregar otro.</p>}
      {value.map((item, index) => {
        const itemPath = [...path, index];
        const errors = errorsUnder(ctx.issues, itemPath);
        const expanded = open.has(index) || requested === index;
        const title = String(item?.[field.itemLabel] ?? '').trim() || (reel ? 'Nuevo reel' : `Elemento ${index + 1}`);
        return (
          <div class="list-item" key={keys.current[index]}>
            <div class="list-item-header">
              <button class="list-item-title" type="button" aria-expanded={String(expanded)} onClick={() => toggle(index)}>
                <Icon name={expanded ? 'up' : 'down'} />
                {item.image && <img src={ctx.imageUrls[item.image] ?? item.image} alt="" />}
                <span>{title}</span>
                <ErrorBadge count={errors} />
              </button>
              <button class="icon-button" type="button" aria-label={`Subir ${title}`} disabled={index === 0} onClick={() => move(index, index - 1)}>
                <Icon name="up" />
              </button>
              <button class="icon-button" type="button" aria-label={`Bajar ${title}`} disabled={index === value.length - 1} onClick={() => move(index, index + 1)}>
                <Icon name="down" />
              </button>
              {field.min < field.max && <button class="icon-button remove" type="button" aria-label={`Eliminar ${title}`} title={value.length <= field.min ? `Conserva al menos ${field.min} elementos` : 'Eliminar'} disabled={value.length <= field.min} onClick={() => setDeleting({ index, title })}>
                <Icon name="trash" />
              </button>}
            </div>
            {expanded && (
              <div class="list-item-body">
                {reel && <ReelCover item={item} path={itemPath} field={field.fields.find((part) => part.type === 'image')} ctx={ctx} />}
                <Fields fields={reel ? field.fields.filter((part) => !['code', 'image'].includes(part.key)) : field.fields} path={itemPath} value={item} ctx={ctx} />
              </div>
            )}
          </div>
        );
      })}
      {deleting && <ConfirmDialog title="Eliminar elemento" message={`Se quitará «${deleting.title}» del borrador. La web cambiará cuando publiques.`}
        danger confirmLabel="Eliminar" onConfirm={() => remove(deleting.index)} onCancel={() => setDeleting(null)} />}
    </fieldset>
  );
}
