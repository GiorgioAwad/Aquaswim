import { useState } from 'preact/hooks';
import { GOOGLE_FONTS } from '../../../src/content/google-fonts.js';

const NAMES = Object.keys(GOOGLE_FONTS);
const loaded = new Set();

// Carga la fuente en el panel para verla al pasar el cursor.
export function loadFont(family) {
  if (loaded.has(family) || !Object.hasOwn(GOOGLE_FONTS, family)) return;
  loaded.add(family);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=' + family.replace(/ /g, '+') + '&display=swap';
  document.head.append(link);
}

export function FontPicker({ id, value, onPick }) {
  const [query, setQuery] = useState(null);
  const [active, setActive] = useState(0);
  const open = query !== null;
  const needle = (query ?? '').trim().toLowerCase();
  const matches = open ? NAMES.filter((name) => name.toLowerCase().includes(needle))
    .sort((a, b) => Number(b.toLowerCase().startsWith(needle)) - Number(a.toLowerCase().startsWith(needle))).slice(0, 40) : [];
  const choose = (name) => { onPick(name); setQuery(null); };
  return (
    <div class="font-picker">
      <input id={id} type="text" role="combobox" aria-expanded={open ? 'true' : 'false'} aria-controls={id + '-lista'}
        aria-autocomplete="list" autocomplete="off" value={open ? query : value}
        placeholder="Buscar fuente de Google Fonts"
        onFocus={(event) => { setQuery(''); setActive(0); event.currentTarget.select(); }}
        onBlur={() => setTimeout(() => setQuery(null), 120)}
        onInput={(event) => { setQuery(event.currentTarget.value); setActive(0); }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') { event.preventDefault(); setActive(Math.min(active + 1, matches.length - 1)); }
          else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(Math.max(active - 1, 0)); }
          else if (event.key === 'Enter' && matches[active]) { event.preventDefault(); choose(matches[active]); }
          else if (event.key === 'Escape') setQuery(null);
        }} />
      {open ? (
        <ul id={id + '-lista'} class="font-list" role="listbox" aria-label="Fuentes">
          {matches.length ? matches.map((name, index) => (
            <li key={name} role="option" aria-selected={index === active ? 'true' : 'false'} class={index === active ? 'is-active' : ''}
              onMouseDown={(event) => { event.preventDefault(); choose(name); }}
              onMouseEnter={() => { setActive(index); loadFont(name); }}
              style={loaded.has(name) ? { fontFamily: `'${name}', sans-serif` } : undefined}>{name}</li>
          )) : <li class="font-empty">Sin resultados</li>}
        </ul>
      ) : null}
    </div>
  );
}
