import { body } from 'express-validator';
import { ROLES } from '../models/index.js';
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
  fileRule,
} from './common.js';

export const loginRules = [
  body('userNameOrEmail').trim().notEmpty().withMessage('El usuario o correo es requerido'),
  body('password').notEmpty().withMessage('La contraseña es requerida'),
];

const personRules = [
  requiredText('firstName', 'El nombre', 80),
  requiredText('lastName', 'El apellido', 80),
  userNameRule(),
  emailRule(),
  passwordRule(),
  confirmPasswordRule(),
  phoneRule(),
];

/** API: register-client y register-delivery. */
export const registerUserRules = [...personRules, fileRule('profileImage', 'La foto de perfil', { required: true })];

/** Web: un solo formulario con select de rol (Cliente o Delivery). */
export const registerWebRules = [
  ...registerUserRules,
  body('role').isIn([ROLES.CLIENT, ROLES.DELIVERY]).withMessage('Seleccione si se registra como Cliente o Delivery'),
];

export const registerCommerceRules = [
  userNameRule(),
  emailRule(),
  passwordRule(),
  confirmPasswordRule(),
  requiredText('name', 'El nombre del comercio', 120),
  optionalText('description', 'La descripción', 500),
  phoneRule(),
  timeRule('openingTime', 'La hora de apertura'),
  timeRule('closingTime', 'La hora de cierre'),
  mongoIdBody('commerceTypeId', 'El tipo de comercio'),
  fileRule('logo', 'El logo del comercio', { required: true }),
];

export const confirmEmailRules = [body('token').trim().notEmpty().withMessage('El token es requerido')];

export const forgotPasswordRules = [
  body('userNameOrEmail').trim().notEmpty().withMessage('El usuario o correo es requerido'),
];

export const resetPasswordRules = [passwordRule(), confirmPasswordRule()];
export const resetPasswordApiRules = [
  body('token').trim().notEmpty().withMessage('El token es requerido'),
  ...resetPasswordRules,
];
