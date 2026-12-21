/*
  Estado del editor como reductor puro: lo publicado, el borrador y la versión
  de partida (baseCommit) con la que se publicará. Aquí se respetan las reglas
  de estructura: la portada va primero y no se oculta; cada lista respeta su
  mínimo y su máximo.
*/
import { getIn, setIn, updateIn, moveItem, removeAt } from './paths.js';
import { newItem } from './content-tools.js';
import { countChanges } from '../../../src/content/changes.js';
import { isCustom } from '../../../src/content/schema.js';
import { defaultPieces, sectionPieces } from '../../../src/content/pieces.js';
import { transferContent } from './transfer.js';

// Todo borrador trabaja con piezas: lo antiguo (blocks, blocksAt) se migra al cargar.
export function withPieces(content) {
  if (!Array.isArray(content?.sections)) return content;
  const missing = (section) => section && typeof section === 'object' && !Array.isArray(section.pieces);
  if (!content.sections.some(missing)) return content;
  return {
    ...content,
    sections: content.sections.map((section) => {
      if (!missing(section)) return section;
      const { blocks, blocksAt, ...rest } = section;
      return { ...rest, pieces: sectionPieces(section) };
    })
  };
}

const UNDO_LIMIT = 30;
export const initialState = { published: null, draft: null, baseCommit: null, undo: [], undoGroup: null };

export function editorReducer(state, action) {
  const history = state.undo ?? [];
  if (action.type === 'undo') {
    const previous = history.at(-1);
    return previous ? { ...state, draft: previous.draft, undo: history.slice(0, -1), undoGroup: null } : state;
  }
  const next = applyAction(state, action);
  if (next === state) return state;
  if (action.type === 'accepted') {
    const accepted = history.findLastIndex(({ draft }) => draft === action.content);
    return { ...next, undo: accepted >= 0 ? history.slice(accepted) : [], undoGroup: null };
  }
  if (['loaded', 'discard', 'reloaded'].includes(action.type)) {
    return { ...next, undo: [], undoGroup: null };
  }
  if (next.draft === state.draft) return state;
  const undoGroup = action.undoGroup ?? null;
  if (undoGroup && undoGroup === state.undoGroup) {
    const previous = history.at(-1);
    if (getIn(previous.draft, action.path) === action.value) {
      return { ...next, undo: history.slice(0, -1), undoGroup: null };
    }
    return next;
  }
  const undo = [...history.slice(1 - UNDO_LIMIT), { draft: state.draft, selection: action.previousSelection }];
  return { ...next, undo, undoGroup };
}

function applyAction(state, action) {
  switch (action.type) {
    case 'loaded': {
      const published = { content: withPieces(action.content), commit: action.commit };
      const stored = Array.isArray(action.stored?.content?.sections)
        ? { ...action.stored, content: withPieces(action.stored.content) } : null;
      if (stored && countChanges(published.content, stored.content) === 0) {
        return { published, draft: stored.content, baseCommit: action.commit };
      }
      return stored
        ? { published, draft: stored.content, baseCommit: stored.baseCommit }
        : { published, draft: published.content, baseCommit: action.commit };
    }
    case 'edit':
      return getIn(state.draft, action.path) === action.value ? state : { ...state, draft: setIn(state.draft, action.path, action.value) };
    case 'transfer':
      return { ...state, draft: transferContent(state.draft, action) };
    case 'listAdd': {
      const list = getIn(state.draft, action.path);
      if (list.length >= action.field.max) return state;
      return { ...state, draft: setIn(state.draft, action.path, [...list, newItem(action.field.fields)]) };
    }
    case 'listRemove': {
      const list = getIn(state.draft, action.path);
      if (list.length <= action.field.min) return state;
      return { ...state, draft: setIn(state.draft, action.path, removeAt(list, action.index)) };
    }
    case 'listMove':
    case 'sectionMove': {
      if (action.type === 'sectionMove' && (action.from === 0 || action.to === 0)) return state;
      const path = action.path ?? ['sections'];
      const list = getIn(state.draft, path);
      const next = moveItem(list, action.from, action.to);
      return list === next ? state : { ...state, draft: setIn(state.draft, path, next) };
    }
    case 'sectionAdd': {
      if (!isCustom(action.id) || state.draft.sections.some((section) => section.type === action.id)) return state;
      const section = {
        type: action.id, visible: true, title: action.title, body: '', image: '', imageAlt: '',
        nav: { label: action.title.slice(0, 30), main: false, footer: false },
        pieces: defaultPieces(action.id)
      };
      return { ...state, draft: updateIn(state.draft, ['sections'], (list) => [...list, section]) };
    }
    case 'sectionRemove':
      if (!isCustom(state.draft.sections[action.index]?.type)) return state;
      return { ...state, draft: updateIn(state.draft, ['sections'], (list) => removeAt(list, action.index)) };
    case 'sectionToggle':
      if (action.index === 0) return state;
      return { ...state, draft: updateIn(state.draft, ['sections', action.index, 'visible'], (visible) => !visible) };
    case 'discard':
      return { ...state, draft: state.published.content, baseCommit: state.published.commit };
    case 'restore':
      return { ...state, draft: withPieces(action.content) };
    case 'accepted':
      return { published: { content: action.content, commit: action.commit }, draft: state.draft, baseCommit: action.commit };
    case 'reloaded':
      return { published: { content: withPieces(action.content), commit: action.commit }, draft: withPieces(action.content), baseCommit: action.commit };
    default:
      throw new Error(`Acción desconocida: ${action.type}`);
  }
}

/** Cambios del borrador frente a lo publicado. */
export const pendingChanges = (state) => countChanges(state.published.content, state.draft);
