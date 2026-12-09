import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, Commerce, ROLES } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getRoleName } from '../utils/roles.js';

/**
 * Verifica el JWT Bearer. Sin token, token inválido/expirado o usuario inactivo => 401.
 * Deja en req.auth: { userId, role, user, commerceId? }.
 */
export async function jwtAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(AppError.unauthorized('Se requiere el encabezado Authorization: Bearer {token}'));
  }
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    return next(AppError.unauthorized(err.name === 'TokenExpiredError' ? 'El token ha expirado' : 'Token inválido'));
  }
  const user = await User.findById(payload.sub).lean();
  if (!user) return next(AppError.unauthorized('El usuario del token ya no existe'));
  if (!user.isActive) return next(AppError.unauthorized('La cuenta está inactiva'));

  const role = await getRoleName(user.role);
  req.auth = { userId: String(user._id), role, user };
  if (role === ROLES.COMMERCE) {
    const commerce = await Commerce.findOne({ user: user._id }, '_id').lean();
    if (!commerce) return next(AppError.unauthorized('El comercio asociado no existe'));
    req.auth.commerceId = String(commerce._id);
  }
  return next();
}

/** Autorización por rol: autenticado pero con otro rol => 403. */
export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.auth) return next(AppError.unauthorized());
    if (!roles.includes(req.auth.role)) {
      return next(AppError.forbidden(`Este recurso requiere el rol: ${roles.join(' o ')}`));
    }
    return next();
  };
