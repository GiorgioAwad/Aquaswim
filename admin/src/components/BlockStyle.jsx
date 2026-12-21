import { useState } from 'preact/hooks';
import { GOOGLE_FONTS } from '../../../src/content/google-fonts.js';
import { TEXT_DEFAULTS, IMAGE_DEFAULTS, WIDTHS as WIDTH_KEYS } from '../../../src/content/block-style.js';
import { FontPicker } from './FontPicker.jsx';

const DEFAULTS = TEXT_DEFAULTS;
const HEX = /^#[0-9a-f]{6}$/i;
const WIDTHS = WIDTH_KEYS.map((key) => [key, key === 'full' ? 'Completo' : key]);
const VALIGNS = [['start', 'Arriba'], ['center', 'Centro'], ['end', 'Abajo']];
const ALIGNS = [['left', 'Izquierda'], ['center', 'Centro'], ['right', 'Derecha'], ['justify', 'Justificado']];
const FITS = [['contain', 'Contener'], ['cover', 'Recortar']];

function Choice({ label, options, value, onPick }) {
  return (
    <div class="style-row" role="group" aria-label={label}>
      <span class="style-label">{label}</span>
      <span class="choice">
        {options.map(([key, text]) => (
          <button key={key} type="button" class={'choice-button' + (value === key ? ' is-on' : '')} aria-pressed={value === key ? 'true' : 'false'}
            aria-label={label + ': ' + text} onClick={() => onPick(key)}>{text}</button>
        ))}
      </span>
    </div>
  );
}

function NumberRow({ label, id, value, min, max, step = 1, onChange }) {
  const set = (raw, typing) => {
    if (raw === '' || Number.isNaN(Number(raw))) return;
    // Al teclear solo se aplica un valor ya válido; al salir del campo se ajusta al rango.
    if (typing && (Number(raw) < min || Number(raw) > max)) return;
    const number = Math.min(max, Math.max(min, Number(raw)));
    onChange(step < 1 ? Number(number.toFixed(step < 0.1 ? 2 : 1)) : Math.round(number));
  };
  return (
    <div class="style-row">
      <label class="style-label" for={id}>{label}</label>
      <span class="num">
        <input type="range" aria-label={label + ' (deslizador)'} min={min} max={max} step={step} value={value} onInput={(e) => set(e.currentTarget.value)} />
        <input id={id} type="number" min={min} max={max} step={step} value={value} onInput={(e) => set(e.currentTarget.value, true)} onChange={(e) => set(e.currentTarget.value)} />
      </span>
    </div>
  );
}

function HexInput({ label, value, onChange }) {
  const [draft, setDraft] = useState(null);
  const shown = draft ?? value;
  return (
    <span class="num">
      <input type="color" aria-label={label + ' (selector)'} value={HEX.test(value) ? value : '#000000'} onInput={(e) => { setDraft(null); onChange(e.currentTarget.value); }} />
      <input type="text" aria-label={label + ' (hex)'} maxLength={7} value={shown} spellcheck={false}
        onInput={(e) => { setDraft(e.currentTarget.value); if (HEX.test(e.currentTarget.value)) onChange(e.currentTarget.value.toLowerCase()); }}
        onBlur={() => setDraft(null)} />
    </span>
  );
}

const compact = (object) => {
  const entries = Object.entries(object).filter(([, value]) => value !== undefined);
  return entries.length ? Object.fromEntries(entries) : undefined;
};

export function BlockStyle({ block, kind, path, ctx, n, name }) {
  const style = block.style ?? {};
  const layout = block.layout ?? {};
  const id = 'estilo-' + path.join('-');
  const write = (patch) => {
    const next = { ...block, ...patch };
    for (const key of ['style', 'layout']) if (next[key] === undefined) delete next[key];
    ctx.dispatch({ type: 'edit', path, value: next });
  };
  const setStyle = (patch) => write({ style: compact({ ...style, ...patch }) });
  const setLayout = (key, value, base) => write({ layout: compact({ ...layout, [key]: value === base ? undefined : value }) });
  const font = style.font ?? DEFAULTS.font;
  const weights = GOOGLE_FONTS[font] ?? [400, 700];
  const text = kind === 'text';
  const used = Boolean(block.style || block.layout);
  return (
    <details class="block-style">
      <summary>Estilo de: {name ?? 'la cajita ' + n}{used ? ' · personalizado' : ''}</summary>
      <div class="style-body">
        {text ? (
          <>
            <div class="style-row">
              <label class="style-label" for={id + '-font'}>Fuente</label>
              <FontPicker id={id + '-font'} value={font} onPick={(name) => {
                const list = GOOGLE_FONTS[name] ?? [];
                setStyle({ font: name, weight: list.includes(style.weight) ? style.weight : undefined });
              }} />
            </div>
            <div class="style-row">
              <label class="style-label" for={id + '-weight'}>Peso</label>
              <select id={id + '-weight'} value={String(style.weight ?? (weights.includes(400) ? 400 : weights[0]))}
                onChange={(e) => setStyle({ weight: Number(e.currentTarget.value) })}>
                {weights.map((weight) => <option key={weight} value={weight}>{weight}</option>)}
              </select>
            </div>
            <NumberRow label="Tamaño (px)" id={id + '-size'} min={10} max={120} value={style.size ?? DEFAULTS.size} onChange={(size) => setStyle({ size })} />
            <NumberRow label="Interlineado" id={id + '-lh'} min={0.8} max={3} step={0.1} value={style.lineHeight ?? DEFAULTS.lineHeight} onChange={(lineHeight) => setStyle({ lineHeight })} />
            <NumberRow label="Espaciado de letras (em)" id={id + '-ls'} min={-0.1} max={0.5} step={0.01} value={style.letterSpacing ?? DEFAULTS.letterSpacing} onChange={(letterSpacing) => setStyle({ letterSpacing })} />
            <NumberRow label="Relleno (px)" id={id + '-pad'} min={0} max={80} value={style.padding ?? DEFAULTS.padding} onChange={(padding) => setStyle({ padding })} />
            <NumberRow label="Borde redondeado (px)" id={id + '-rad'} min={0} max={60} value={style.radius ?? DEFAULTS.radius} onChange={(radius) => setStyle({ radius })} />
            <div class="style-row"><span class="style-label">Color del texto</span>
              <HexInput label="Color del texto" value={style.color ?? DEFAULTS.color} onChange={(color) => setStyle({ color })} /></div>
            <div class="style-row"><span class="style-label">Fondo</span>
              <span class="num">
                <HexInput label="Color de fondo" value={style.background ?? '#ffffff'} onChange={(background) => setStyle({ background })} />
                <label class="inline-check"><input type="checkbox" checked={!style.background} onChange={(e) => setStyle({ background: e.currentTarget.checked ? undefined : '#ffffff' })} /> Sin fondo</label>
              </span></div>
            <Choice label="Alineación del texto" options={ALIGNS} value={style.align ?? DEFAULTS.align} onPick={(align) => setStyle({ align })} />
            <div class="style-row"><span class="style-label">Mayúsculas</span>
              <label class="inline-check"><input type="checkbox" checked={style.uppercase === true} onChange={(e) => setStyle({ uppercase: e.currentTarget.checked ? true : undefined })} /> Todo en mayúsculas</label></div>
          </>
        ) : (
          <>
            <NumberRow label="Borde redondeado (px)" id={id + '-rad'} min={0} max={60} value={style.radius ?? IMAGE_DEFAULTS.radius} onChange={(radius) => setStyle({ radius })} />
            <Choice label="Ajuste de la imagen" options={FITS} value={style.fit ?? IMAGE_DEFAULTS.fit} onPick={(fit) => setStyle({ fit })} />
          </>
        )}
        <Choice label="Ancho" options={WIDTHS} value={layout.width ?? 'full'} onPick={(width) => setLayout('width', width, 'full')} />
        <Choice label="Alineación vertical" options={VALIGNS} value={layout.valign ?? 'start'} onPick={(valign) => setLayout('valign', valign, 'start')} />
        <button type="button" class="button" disabled={!used} onClick={() => write({ style: undefined, layout: undefined })}>Restablecer estilo</button>
      </div>
    </details>
  );
}
