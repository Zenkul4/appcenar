import { body, query } from 'express-validator';
import { ROLES, ORDER_STATUS } from '../models/index.js';
import {
  requiredText,
  optionalText,
  emailRule,
  phoneRule,
  userNameRule,
  passwordRule,
  confirmPasswordRule,
  timeRule,
  mongoIdBody,
  optionalBoolean,
  fileRule,
  dynamicRules,
} from './common.js';

// ---------- Account (el contrato cambia según el rol) ----------
const personProfileRules = [
  requiredText('firstName', 'El nombre', 80),
  requiredText('lastName', 'El apellido', 80),
  phoneRule(),
  fileRule('profileImage', 'La foto', { required: false }),
];
const commerceProfileRules = [
  emailRule(),
  phoneRule(),
  timeRule('openingTime', 'La hora de apertura'),
  timeRule('closingTime', 'La hora de cierre'),
  fileRule('logo', 'El logo', { required: false }),
];
export const profileRulesFor = (getRole) =>
  dynamicRules((req) => (getRole(req) === ROLES.COMMERCE ? commerceProfileRules : personProfileRules));

// ---------- Addresses ----------
export const addressRules = [
  requiredText('label', 'El nombre de la dirección', 60),
  requiredText('street', 'La calle', 150),
  requiredText('sector', 'El sector', 100),
  requiredText('city', 'La ciudad', 100),
  requiredText('reference', 'La referencia', 250),
];

// ---------- Favorites ----------
export const favoriteRules = [mongoIdBody('commerceId', 'El comercio')];

// ---------- Orders ----------
export const createOrderRules = [
  mongoIdBody('addressId', 'La dirección'),
  body('items').isArray({ min: 1 }).withMessage('El pedido debe contener al menos un item'),
  body('items.*.productId').isMongoId().withMessage('productId no es válido'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('quantity debe ser un entero mayor que 0').toInt(),
];
export const orderStatusQuery = [
  query('status')
    .optional()
    .isIn(Object.values(ORDER_STATUS))
    .withMessage(`status debe ser: ${Object.values(ORDER_STATUS).join(', ')}`),
];
export const commerceListQuery = [
  query('commerceTypeId').optional().isMongoId().withMessage('commerceTypeId no es un id válido'),
];

// ---------- Categories ----------
export const categoryRules = [
  requiredText('name', 'El nombre de la categoría', 80),
  requiredText('description', 'La descripción', 250),
];

// ---------- Products ----------
const productBase = [
  requiredText('name', 'El nombre del producto', 120),
  requiredText('description', 'La descripción', 500),
  body('price')
    .trim()
    .notEmpty()
    .withMessage('El precio es requerido')
    .bail()
    .isFloat({ min: 0.01 })
    .withMessage('El precio debe ser un número mayor que 0')
    .toFloat(),
  mongoIdBody('categoryId', 'La categoría'),
  optionalBoolean('isActive'),
];
export const createProductRules = [...productBase, fileRule('image', 'La imagen del producto', { required: true })];
export const updateProductRules = [...productBase, fileRule('image', 'La imagen del producto', { required: false })];

// ---------- Admin users ----------
const adminPersonRules = [
  requiredText('firstName', 'El nombre', 80),
  requiredText('lastName', 'El apellido', 80),
  userNameRule(),
  emailRule(),
];
const idCardRule = requiredText('idCard', 'La cédula', 20);
const optionalIdCard = optionalText('idCard', 'La cédula', 20);

/** Contraseña opcional al editar; si se envía debe venir con su confirmación. */
const optionalPasswordRules = [
  body('password').optional({ values: 'falsy' }).isLength({ min: 6, max: 100 }).withMessage('La contraseña debe tener al menos 6 caracteres'),
  body('confirmPassword')
    .custom((value, { req }) => !req.body.password || value === req.body.password)
    .withMessage('La contraseña y su confirmación no coinciden'),
];

// API (ApiCenar): phone requerido
export const createAdminApiRules = [...adminPersonRules, passwordRule(), confirmPasswordRule(), phoneRule(), optionalIdCard];
export const updateAdminApiRules = [...adminPersonRules, phoneRule(), optionalIdCard, ...optionalPasswordRules];
// Web (AppCenar): cédula requerida
// AppCenar: "todos los campos son requeridos" también al editar (incluida la contraseña y su confirmación)
export const createAdminWebRules = [...adminPersonRules, idCardRule, passwordRule(), confirmPasswordRule()];
export const updateAdminWebRules = [...adminPersonRules, idCardRule, passwordRule(), confirmPasswordRule()];

export const userStatusRules = [
  body('isActive').exists({ values: 'null' }).withMessage('isActive es requerido').bail().isBoolean().withMessage('isActive debe ser true o false').toBoolean(),
];

// ---------- Configurations ----------
export const configurationRules = [
  body('key').optional().trim().notEmpty().withMessage('key no puede estar vacía'),
  body('value').exists({ values: 'null' }).withMessage('El valor es requerido').bail().trim().notEmpty().withMessage('El valor es requerido'),
];

// ---------- Commerce types ----------
export const createCommerceTypeApiRules = [
  requiredText('name', 'El nombre', 80),
  optionalText('description', 'La descripción', 250),
  optionalBoolean('isActive'),
  fileRule('icon', 'El icono', { required: true }),
];
export const updateCommerceTypeApiRules = [
  requiredText('name', 'El nombre', 80),
  optionalText('description', 'La descripción', 250),
  optionalBoolean('isActive'),
  fileRule('icon', 'El icono', { required: false }),
];
export const createCommerceTypeWebRules = [
  requiredText('name', 'El nombre', 80),
  requiredText('description', 'La descripción', 250),
  fileRule('icon', 'El icono', { required: true }),
];
export const updateCommerceTypeWebRules = [
  requiredText('name', 'El nombre', 80),
  requiredText('description', 'La descripción', 250),
  fileRule('icon', 'El icono', { required: false }),
];
