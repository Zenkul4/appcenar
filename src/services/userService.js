import { User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/listQuery.js';

const ciEquals = (value) => ({ $regex: `^${escapeRegex(String(value).trim())}$`, $options: 'i' });

/** Valida unicidad global de userName y email (409 si alguno existe). */
export async function assertUniqueUser({ userName, email }, excludeId = null) {
  const exclude = excludeId ? { _id: { $ne: excludeId } } : {};
  const errors = [];
  if (userName && (await User.exists({ userName: ciEquals(userName), ...exclude }))) {
    errors.push({ field: 'userName', message: 'El nombre de usuario ya está en uso' });
  }
  if (email && (await User.exists({ email: String(email).trim().toLowerCase(), ...exclude }))) {
    errors.push({ field: 'email', message: 'El correo ya está registrado' });
  }
  if (errors.length) throw AppError.conflict('El nombre de usuario o el correo ya existen en el sistema', errors);
}

export function findByUserNameOrEmail(value) {
  const v = String(value ?? '').trim();
  return User.findOne({ $or: [{ email: v.toLowerCase() }, { userName: ciEquals(v) }] });
}
