import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { User, Commerce, CommerceType, ROLES } from '../models/index.js';
import { env } from '../config/env.js';
import { runInTransaction } from '../config/db.js';
import { sendMail } from '../config/mailer.js';
import { AppError } from '../utils/AppError.js';
import { generateToken, hashToken } from '../utils/tokens.js';
import { getRoleId, getRoleName } from '../utils/roles.js';
import { activationEmail, resetPasswordEmail } from '../utils/mailTemplates.js';
import { assertUniqueUser, findByUserNameOrEmail } from './userService.js';

export const hashPassword = (plain) => bcrypt.hash(plain, 10);

/** Autentica con userName o email. Rechaza credenciales inválidas y cuentas inactivas (401). */
export async function login(userNameOrEmail, password) {
  const user = await findByUserNameOrEmail(userNameOrEmail);
  if (!user || !(await bcrypt.compare(String(password), user.password))) {
    throw AppError.unauthorized('Usuario/correo o contraseña incorrectos', 'INVALID_CREDENTIALS');
  }
  if (!user.isActive) {
    throw AppError.unauthorized(
      'Su cuenta está inactiva. Revise su correo para activarla o contacte a un administrador.',
      'INACTIVE_ACCOUNT'
    );
  }
  const roleName = await getRoleName(user.role);
  return { user, roleName };
}

export function issueJwt(user, roleName) {
  const token = jwt.sign({ sub: String(user._id), role: roleName }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
  const { exp } = jwt.decode(token);
  return {
    token,
    expiresAt: new Date(exp * 1000).toISOString(),
    user: { id: String(user._id), userName: user.userName, email: user.email, role: roleName },
  };
}

async function sendActivation(user, rawToken, displayName) {
  const link = `${env.appUrl}/activate/${rawToken}`;
  await sendMail({
    to: user.email,
    subject: 'AppCenar - Activa tu cuenta',
    html: activationEmail(displayName || user.firstName || user.userName, link),
  });
}

/** Registro de Client o Delivery: se crea inactivo y se envía el correo de activación. */
export async function registerUser(roleName, data, profileImage) {
  if (![ROLES.CLIENT, ROLES.DELIVERY].includes(roleName)) {
    throw AppError.badRequest('Rol inválido para el registro', [{ field: 'role', message: 'Seleccione Cliente o Delivery' }]);
  }
  await assertUniqueUser(data);
  const t = generateToken();
  const user = await User.create({
    firstName: data.firstName,
    lastName: data.lastName,
    userName: data.userName,
    email: data.email,
    password: await hashPassword(data.password),
    phone: data.phone,
    profileImage: profileImage || '',
    role: await getRoleId(roleName),
    isActive: false,
    isAvailable: true, // un delivery nuevo queda libre para futuras asignaciones
    activationToken: t.hash,
    activationTokenExpires: t.expires,
  });
  await sendActivation(user, t.raw);
  return user;
}

/** Registro de Commerce: crea el User (rol Commerce) y su perfil Commerce relacionado, inactivo. */
export async function registerCommerce(data, logo) {
  await assertUniqueUser(data);
  if (!mongoose.isValidObjectId(data.commerceTypeId) || !(await CommerceType.exists({ _id: data.commerceTypeId }))) {
    throw AppError.badRequest('El tipo de comercio no existe', [
      { field: 'commerceTypeId', message: 'Seleccione un tipo de comercio válido' },
    ]);
  }
  const t = generateToken();
  const roleId = await getRoleId(ROLES.COMMERCE);
  const passwordHash = await hashPassword(data.password);

  const { user, commerce } = await runInTransaction(async (session) => {
    const [u] = await User.create(
      [
        {
          firstName: data.name,
          lastName: '',
          userName: data.userName,
          email: data.email,
          password: passwordHash,
          phone: data.phone,
          role: roleId,
          isActive: false,
          activationToken: t.hash,
          activationTokenExpires: t.expires,
        },
      ],
      { session }
    );
    const [c] = await Commerce.create(
      [
        {
          user: u._id,
          name: data.name,
          description: data.description || '',
          logo: logo || '',
          openingTime: data.openingTime,
          closingTime: data.closingTime,
          commerceType: data.commerceTypeId,
        },
      ],
      { session }
    );
    return { user: u, commerce: c };
  });

  await sendActivation(user, t.raw, commerce.name);
  return { user, commerce };
}

/** Activa la cuenta con el token del correo. El token se invalida al usarse. */
export async function confirmEmail(rawToken) {
  const user = await User.findOne({ activationToken: hashToken(rawToken) });
  if (!user) throw AppError.notFound('Token de activación no encontrado o ya utilizado');
  if (!user.activationTokenExpires || user.activationTokenExpires < new Date()) {
    throw AppError.badRequest('El token de activación ha expirado. Contacte a un administrador.');
  }
  user.isActive = true;
  user.activationToken = null;
  user.activationTokenExpires = null;
  await user.save();
  return user;
}

/** Genera el token de recuperación y envía el correo si el usuario existe. */
export async function forgotPassword(userNameOrEmail) {
  const user = await findByUserNameOrEmail(userNameOrEmail);
  if (!user) return false;
  const t = generateToken();
  user.resetToken = t.hash;
  user.resetTokenExpires = t.expires;
  await user.save();
  const link = `${env.appUrl}/reset-password/${t.raw}`;
  await sendMail({
    to: user.email,
    subject: 'AppCenar - Restablecer contraseña',
    html: resetPasswordEmail(user.firstName || user.userName, link),
  });
  return true;
}

async function findValidResetUser(rawToken) {
  const user = await User.findOne({ resetToken: hashToken(rawToken) });
  if (!user) throw AppError.badRequest('El enlace de recuperación no es válido o ya fue utilizado');
  if (!user.resetTokenExpires || user.resetTokenExpires < new Date()) {
    throw AppError.badRequest('El enlace de recuperación ha expirado. Solicite uno nuevo.');
  }
  return user;
}

export async function assertResetTokenValid(rawToken) {
  await findValidResetUser(rawToken);
}

/** Cambia la contraseña con el token del correo y lo invalida. */
export async function resetPassword(rawToken, password) {
  const user = await findValidResetUser(rawToken);
  user.password = await hashPassword(password);
  user.resetToken = null;
  user.resetTokenExpires = null;
  await user.save();
  return user;
}
