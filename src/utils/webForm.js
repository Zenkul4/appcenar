import { AppError } from './AppError.js';
import { errorsToMap } from '../middlewares/validate.js';
import { cleanupRequestUpload } from '../config/upload.js';

/**
 * Envuelve la acción POST de un formulario web: si el servicio lanza un error de negocio
 * (400/401/404/409) se vuelve a mostrar el formulario con el mensaje y los valores enviados.
 * localsFn(req) aporta los datos que la vista necesita (selects, el registro editado, etc.).
 */
export const formAction = (view, localsFn, handler) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (err) {
    if (!(err instanceof AppError) || err.status >= 500 || err.status === 403) throw err;
    cleanupRequestUpload(req);
    const locals = localsFn ? await localsFn(req) : {};
    const errorList = err.errors?.length ? err.errors : [];
    res.status(err.status).render(view, {
      ...locals,
      errors: errorsToMap(errorList),
      errorList,
      formError: err.message,
      old: req.body,
    });
  }
};

/** Para acciones sin formulario propio (botones): muestra el error como flash y redirige. */
export const flashAction = (handler, fallbackRedirect) => async (req, res) => {
  try {
    await handler(req, res);
  } catch (err) {
    if (!(err instanceof AppError) || err.status >= 500) throw err;
    req.flash('error', err.message);
    const target = typeof fallbackRedirect === 'function' ? fallbackRedirect(req) : fallbackRedirect;
    res.redirect(target);
  }
};

/** Solo permite redirecciones internas (evita open redirect con returnTo). */
export const safeReturn = (value, fallback) =>
  typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : fallback;
