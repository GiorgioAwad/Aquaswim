import { useLayoutEffect, useRef } from 'preact/hooks';

import { toHtml, toMarkdown } from '../lib/rich-text.js';

export function RichText({ id, label, value, invalid, describedBy, onChange }) {
  const ref = useRef(null);
  const undoGroup = useRef(null);
  useLayoutEffect(() => {
    const element = ref.current;
    // No se reescribe el DOM si lo escrito ya equivale al valor: así el cursor no salta.
    if (element && toMarkdown(element) !== value) element.innerHTML = toHtml(value);
  }, [value]);
  const emit = () => onChange(toMarkdown(ref.current), undoGroup.current);
  const bold = () => {
    ref.current.focus();
    document.execCommand('bold');
    emit();
  };
  const insert = (text) => {
    document.execCommand('insertText', false, text);
    emit();
  };
  return (
    <div class="rich-text">
      <div class="rich-tools">
        <button type="button" class="icon-button rich-bold" aria-label="Negrita (Ctrl+B)" title="Negrita (Ctrl+B)"
          onMouseDown={(event) => event.preventDefault()} onClick={bold}><b>B</b></button>
      </div>
      <div
        ref={ref} id={id} class="rich-editor" contentEditable role="textbox" aria-multiline="true" aria-label={label}
        aria-invalid={invalid ? 'true' : undefined} aria-describedby={describedBy} tabIndex={0}
        onFocus={() => { undoGroup.current = {}; }}
        onInput={emit}
        onBeforeInput={(event) => {
          if (event.inputType === 'insertParagraph' || event.inputType === 'insertLineBreak') {
            event.preventDefault();
            insert('\n');
          } else if (/^format/.test(event.inputType) && event.inputType !== 'formatBold') event.preventDefault();
          else if (event.inputType === 'insertFromDrop') event.preventDefault();
        }}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
            event.preventDefault();
            bold();
          }
        }}
        onPaste={(event) => {
          event.preventDefault();
          insert((event.clipboardData?.getData('text/plain') ?? '').replace(/\r\n?/g, '\n'));
        }}
        onDrop={(event) => event.preventDefault()}
      />
    </div>
  );
}
