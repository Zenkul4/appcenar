import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { cleanupRequestUpload } from '../config/upload.js';

const isApi = (req) => req.originalUrl.startsWith('/api');

function normalize(err) {
  if (err instanceof AppError) return err;
  if (err instanceof mongoose.Error.ValidationError) {
    return AppError.badRequest(
      'Error de validación',
      Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }))
    );
  }
  if (err instanceof mongoose.Error.CastError) return AppError.badRequest(`Valor inválido para ${err.path}`);
  if (err?.code === 11000) return AppError.conflict('El registro ya existe');
  if (err?.type === 'entity.parse.failed') return AppError.badRequest('El cuerpo de la petición no es un JSON válido');
  return null;
}

export function notFoundHandler(req, res) {
  if (isApi(req)) {
    return res.status(404).json({ status: 404, message: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
  }
  return res.status(404).render('errors/error', {
    title: 'Página no encontrada',
    status: 404,
    message: 'La página que busca no existe.',
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  cleanupRequestUpload(req);
  const known = normalize(err);
  if (!known) console.error('[error]', err);
  const status = known?.status ?? 500;
  const message = known?.message ?? 'Error interno del servidor';

  if (isApi(req)) {
    const body = { status, message };
    if (known?.errors?.length) body.errors = known.errors;
    return res.status(status).json(body);
  }
  return res.status(status).render('errors/error', { title: 'Error', status, message });
}
