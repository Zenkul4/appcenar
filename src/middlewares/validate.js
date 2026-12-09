import { validationResult } from 'express-validator';
import { cleanupRequestUpload } from '../config/upload.js';

function collectErrors(req) {
  const errors = validationResult(req)
    .array({ onlyFirstError: true })
    .map((e) => ({ field: e.path ?? e.param ?? 'general', message: e.msg }));
  if (req.fileError && !errors.some((e) => e.message === req.fileError)) {
    errors.push({ field: 'file', message: req.fileError });
  }
  return errors;
}

export const errorsToMap = (errors = []) =>
  errors.reduce((map, e) => {
    if (!map[e.field]) map[e.field] = e.message;
    return map;
  }, {});

/** API: ejecuta las reglas y responde 400 con { status, message, errors } si fallan. */
export const apiValidate = (rules) => [
  ...rules,
  (req, res, next) => {
    const errors = collectErrors(req);
    if (errors.length) {
      cleanupRequestUpload(req);
      return res.status(400).json({ status: 400, message: 'Error de validación', errors });
    }
    return next();
  },
];

/**
 * Web: ejecuta las reglas y, si fallan, vuelve a mostrar el formulario con los errores
 * y los valores enviados. localsFn(req) aporta datos extra de la vista (selects, etc.).
 */
export const webValidate = (rules, view, localsFn) => [
  ...rules,
  async (req, res, next) => {
    const errors = collectErrors(req);
    if (errors.length) {
      cleanupRequestUpload(req);
      const locals = localsFn ? await localsFn(req) : {};
      return res.status(400).render(view, { ...locals, errors: errorsToMap(errors), errorList: errors, old: req.body });
    }
    return next();
  },
];
