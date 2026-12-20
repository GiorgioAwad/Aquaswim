/*
  Si la sesión vence a mitad de una acción, pide entrar otra vez (relogin) y
  repite la acción una vez. El borrador no se pierde en ningún momento.
*/
export async function withSession(action, relogin) {
  try {
    return await action();
  } catch (error) {
    if (error?.status !== 401 || error.code !== 'unauthenticated') throw error;
    await relogin();
    return action();
  }
}
