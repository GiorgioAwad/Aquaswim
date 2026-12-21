/*
  Mensajes entre el panel y su vista previa (mismo origen, por postMessage).
    panel → vista previa: render { content, images, version }, focus { selection, scale },
    vista previa → panel: ready, rendered, invalid, pick { target, selectOnly }, move { move, version }.
*/
export const MESSAGE = {
  render: 'aq:render',
  focus: 'aq:focus',
  ready: 'aq:ready',
  rendered: 'aq:rendered',
  invalid: 'aq:invalid',
  pick: 'aq:pick',
  move: 'aq:move'
};

export const fromSameOrigin = (event, origin = globalThis.location?.origin) =>
  event.origin === origin && typeof event.data?.type === 'string' && event.data.type.startsWith('aq:');
