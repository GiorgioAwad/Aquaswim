import { readFileSync } from 'node:fs';

const SITE = new URL('../content/site.json', import.meta.url);

/** Copia nueva del contenido real del sitio, para mutar sin efectos entre pruebas. */
export const loadSite = () => JSON.parse(readFileSync(SITE, 'utf8'));

export const section = (content, type) => content.sections.find((item) => item.type === type);

export const sectionIndex = (content, type) => content.sections.findIndex((item) => item.type === type);
