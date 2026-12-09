import crypto from 'node:crypto';
import { env } from '../config/env.js';

/** Genera un token aleatorio. Solo el hash se guarda en la BD; el valor en claro viaja por correo. */
export function generateToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: hashToken(raw), expires: new Date(Date.now() + env.tokenExpiresHours * 3600 * 1000) };
}

export function hashToken(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
