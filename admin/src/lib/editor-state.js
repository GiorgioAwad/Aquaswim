/*
  Estado del editor como reductor puro: lo publicado, el borrador y la versión
  de partida (baseCommit) con la que se publicará. Aquí se respetan las reglas
  de estructura: la portada va primero y no se oculta; cada lista respeta su
  mínimo y su máximo.
*/
import { getIn, setIn, updateIn, moveItem, removeAt } from './paths.js';
import { newItem } from './content-tools.js';
import { countChanges } from '../../../src/content/changes.js';

export const initialState = { published: null, draft: null, baseCommit: null };

export function editorReducer(state, action) {
  switch (action.type) {
    case 'loaded': {
      const published = { content: action.content, commit: action.commit };
      const stored = Array.isArray(action.stored?.content?.sections) ? action.stored : null;
      if (stored && countChanges(action.content, stored.content) === 0) {
        return { published, draft: stored.content, baseCommit: action.commit };
      }
      return stored
        ? { published, draft: stored.content, baseCommit: stored.baseCommit }
        : { published, draft: action.content, baseCommit: action.commit };
    }
    case 'edit':
      return { ...state, draft: setIn(state.draft, action.path, action.value) };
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
      return { ...state, draft: updateIn(state.draft, action.path, (list) => moveItem(list, action.from, action.to)) };
    case 'sectionMove':
      if (action.from === 0 || action.to === 0) return state;
      return { ...state, draft: updateIn(state.draft, ['sections'], (list) => moveItem(list, action.from, action.to)) };
    case 'sectionToggle':
      if (action.index === 0) return state;
      return { ...state, draft: updateIn(state.draft, ['sections', action.index, 'visible'], (visible) => !visible) };
    case 'discard':
      return { ...state, draft: state.published.content, baseCommit: state.published.commit };
    case 'restore':
      return { ...state, draft: action.content };
    case 'accepted':
      return { published: { content: action.content, commit: action.commit }, draft: state.draft, baseCommit: action.commit };
    case 'reloaded':
      return { published: { content: action.content, commit: action.commit }, draft: action.content, baseCommit: action.commit };
    default:
      throw new Error(`Acción desconocida: ${action.type}`);
  }
}

/** Cambios del borrador frente a lo publicado. */
export const pendingChanges = (state) => countChanges(state.published.content, state.draft);
