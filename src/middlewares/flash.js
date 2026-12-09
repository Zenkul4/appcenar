/**
 * Mensajes flash guardados en la sesión (se muestran una sola vez tras una redirección).
 * req.flash('success', 'texto') agrega; req.flash('success') devuelve y limpia.
 */
export function flash(req, _res, next) {
  req.flash = (type, message) => {
    if (!req.session) return [];
    const store = (req.session.flash ??= {});
    if (message !== undefined) {
      (store[type] ??= []).push(String(message));
      return store[type].length;
    }
    const messages = store[type] ?? [];
    delete store[type];
    return messages;
  };
  next();
}
