import { esc, text } from '../escape.js';
import { arrow, findSection, heading, whatsappUrl } from '../parts.js';
import { brandMark } from '../icons.js';
import { renderPiecesGrouped } from '../pieces-groups.js';
import { sectionPieces } from '../../content/pieces.js';

export const renderers = {
  eyebrow: (section) => `<p class="eyebrow">${text(section.eyebrow)}</p>`,
  title: (section) => `<h2 id="signup-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2>`,
  intro: (section) => `<p>${text(section.intro)}</p>`,
  form: (section, { content }) => {
    const programs = findSection(content, 'programs').items;
    const options = programs.map((program) => `<option value="${esc(program.formUrl)}">${esc(program.name)}</option>`).join('');
    const whatsapp = whatsappUrl(content.settings.contact);
    return `<form class="signup-form" novalidate>
            <div class="form-heading field-wide"><span>01</span><div><h3>${esc(section.formTitle)}</h3><p>${esc(section.formIntro)}</p></div></div>
            <div class="field field-wide"><label for="program">${esc(section.selectLabel)}</label><select id="program" name="program" required><option value="">${esc(section.selectPlaceholder)}</option>${options}</select></div>
            <button class="button field-wide" type="submit">${esc(section.submitLabel)} ${arrow('arrow-up-right')}</button>
            <p class="form-status field-wide" role="status" aria-live="polite">${esc(section.statusText)}</p>
            <a class="whatsapp-inline field-wide" href="${esc(whatsapp)}" target="_blank" rel="noreferrer"><svg aria-hidden="true"><use href="#icon-whatsapp" /></svg><span>${esc(section.whatsappLead)} <strong>${esc(section.whatsappLabel)}</strong></span>${arrow('arrow-up-right')}</a>
          </form>`;
  }
};

export function render(section, ctx) {
  const labelled = sectionPieces(section).some((piece) => piece.ref === 'title') ? ' aria-labelledby="signup-title"' : '';
  const body = renderPiecesGrouped(section, renderers, ctx, ['eyebrow', 'title', 'intro'],
    (html) => `<div class="signup-copy">
            ${brandMark('signup-mark')}
            <div>${html}</div>
          </div>`);
  return `<section class="signup section" id="inscripciones"${labelled}>
        <div class="container signup-grid reveal pieces">
${body}
        </div>
      </section>`;
}
