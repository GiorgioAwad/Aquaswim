/*
  Única función de Vercel de la API del panel. vercel.json reescribe
  /api/<ruta> y /api/<ruta>/<id> hacia aquí; server/app.js enruta.
  La app se arma en la primera petición y se reutiliza mientras la instancia
  siga viva.
*/
import { createAppFromEnv } from '../server/main.js';

let handle;

export default {
  async fetch(request) {
    handle ??= createAppFromEnv(process.env);
    return handle(request);
  }
};
