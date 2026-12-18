import { esc, text } from '../escape.js';
import { arrow, findSection, heading, whatsappUrl } from '../parts.js';
import { brandMark } from '../icons.js';

export function render(section, { content }) {
  const programs = findSection(content, 'programs').items;
  const options = programs.map((program) => `<option value="${esc(program.formUrl)}">${esc(program.name)}</option>`).join('');
  const whatsapp = whatsappUrl(content.settings.contact);
  return `<section class="signup section" id="inscripciones" aria-labelledby="signup-title">
        <div class="container signup-grid">
          <div class="signup-copy reveal">
            ${brandMark('signup-mark')}
            <div><p class="eyebrow">${text(section.eyebrow)}</p><h2 id="signup-title">${heading(section.title, section.titleAccent, section.titleBreak)}</h2><p>${text(section.intro)}</p></div>
          </div>
          <form class="signup-form reveal" novalidate>
            <div class="form-heading field-wide"><span>01</span><div><h3>${esc(section.formTitle)}</h3><p>${esc(section.formIntro)}</p></div></div>
            <div class="field field-wide"><label for="program">${esc(section.selectLabel)}</label><select id="program" name="program" required><option value="">${esc(section.selectPlaceholder)}</option>${options}</select></div>
            <button class="button field-wide" type="submit">${esc(section.submitLabel)} ${arrow('arrow-up-right')}</button>
            <p class="form-status field-wide" role="status" aria-live="polite">${esc(section.statusText)}</p>
            <a class="whatsapp-inline field-wide" href="${esc(whatsapp)}" target="_blank" rel="noreferrer"><svg aria-hidden="true"><use href="#icon-whatsapp" /></svg><span>${esc(section.whatsappLead)} <strong>${esc(section.whatsappLabel)}</strong></span>${arrow('arrow-up-right')}</a>
          </form>
        </div>
      </section>`;
}
