import { body, param, query } from 'express-validator';

export const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const PHONE_REGEX = /^[0-9+()\-\s]{7,20}$/;
export const USERNAME_REGEX = /^[A-Za-z0-9._-]{3,30}$/;

export const requiredText = (field, label, max = 250) =>
  body(field)
    .trim()
    .notEmpty()
    .withMessage(`${label} es requerido`)
    .bail()
    .isLength({ max })
    .withMessage(`${label} no puede exceder ${max} caracteres`);

export const optionalText = (field, label, max = 500) =>
  body(field).optional({ values: 'null' }).trim().isLength({ max }).withMessage(`${label} no puede exceder ${max} caracteres`);

export const emailRule = (field = 'email') =>
  body(field)
    .trim()
    .notEmpty()
    .withMessage('El correo es requerido')
    .bail()
    .isEmail()
    .withMessage('El correo no es válido')
    .bail()
    .toLowerCase();

export const phoneRule = (field = 'phone') =>
  body(field)
    .trim()
    .notEmpty()
    .withMessage('El teléfono es requerido')
    .bail()
    .matches(PHONE_REGEX)
    .withMessage('El teléfono no es válido');

export const userNameRule = (field = 'userName') =>
  body(field)
    .trim()
    .notEmpty()
    .withMessage('El nombre de usuario es requerido')
    .bail()
    .matches(USERNAME_REGEX)
    .withMessage('El nombre de usuario debe tener de 3 a 30 caracteres (letras, números, punto, guion)');

export const passwordRule = (field = 'password') =>
  body(field)
    .notEmpty()
    .withMessage('La contraseña es requerida')
    .bail()
    .isLength({ min: 6, max: 100 })
    .withMessage('La contraseña debe tener al menos 6 caracteres');

export const confirmPasswordRule = (field = 'confirmPassword', passwordField = 'password') =>
  body(field)
    .notEmpty()
    .withMessage('Debe confirmar la contraseña')
    .bail()
    .custom((value, { req }) => value === req.body[passwordField])
    .withMessage('La contraseña y su confirmación no coinciden');

export const timeRule = (field, label) =>
  body(field)
    .trim()
    .notEmpty()
    .withMessage(`${label} es requerida`)
    .bail()
    .matches(TIME_REGEX)
    .withMessage(`${label} debe tener el formato HH:mm`);

export const mongoIdBody = (field, label) =>
  body(field).trim().notEmpty().withMessage(`${label} es requerido`).bail().isMongoId().withMessage(`${label} no es válido`);

export const mongoIdParam = (field = 'id') => param(field).isMongoId().withMessage(`El parámetro ${field} no es un id válido`);

export const optionalBoolean = (field) =>
  body(field).optional({ values: 'null' }).isBoolean().withMessage(`${field} debe ser true o false`).bail().toBoolean();

/** Valida el archivo subido por Multer (tipo/tamaño ya revisados en upload.js). */
export const fileRule = (field, label, { required }) =>
  body(field).custom((_value, { req }) => {
    if (req.fileError) throw new Error(req.fileError);
    if (required && !req.file) throw new Error(`${label} es requerida`);
    return true;
  });

/** Parámetros estándar de los listados. */
export const listQueryRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('page debe ser un entero mayor o igual a 1'),
  query('pageSize').optional().isInt({ min: 1, max: 100 }).withMessage('pageSize debe estar entre 1 y 100'),
  query('sortDirection').optional().isIn(['asc', 'desc', 'ASC', 'DESC']).withMessage('sortDirection debe ser asc o desc'),
  query('search').optional().isString().isLength({ max: 100 }).withMessage('search no puede exceder 100 caracteres'),
];

/** Ejecuta un conjunto de reglas elegido en tiempo de ejecución (p. ej. según el rol). */
export const dynamicRules = (pickRules) => async (req, _res, next) => {
  for (const rule of pickRules(req)) await rule.run(req);
  next();
};
