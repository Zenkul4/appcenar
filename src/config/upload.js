import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { env } from './env.js';

export const UPLOAD_ROOT = path.resolve('public', 'uploads');
export const UPLOAD_FOLDERS = ['profiles', 'logos', 'products', 'icons'];

const ALLOWED_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

for (const folder of UPLOAD_FOLDERS) {
  fs.mkdirSync(path.join(UPLOAD_ROOT, folder), { recursive: true });
}

function buildUploader(folder) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, path.join(UPLOAD_ROOT, folder)),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomUUID()}${ALLOWED_MIME[file.mimetype]}`),
  });
  return multer({
    storage,
    limits: { fileSize: env.uploadMaxMb * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_MIME[file.mimetype]) return cb(null, true);
      const err = new Error('Tipo de archivo no permitido. Solo se aceptan imágenes JPG, PNG, WEBP o GIF.');
      err.code = 'INVALID_FILE_TYPE';
      return cb(err);
    },
  });
}

/**
 * Middleware que acepta un archivo en `field` y lo guarda en public/uploads/<folder>.
 * Los errores de Multer no cortan la petición: quedan en req.fileError para que
 * el validador los reporte junto al resto de errores (400 en la API, formulario en la web).
 * Si llega el archivo, req.filePath = '/uploads/<folder>/<archivo>'.
 */
export function uploadSingle(folder, field) {
  const handler = buildUploader(folder).single(field);
  return (req, res, next) => {
    handler(req, res, (err) => {
      if (err) {
        req.fileError =
          err.code === 'LIMIT_FILE_SIZE'
            ? `La imagen no puede superar ${env.uploadMaxMb} MB.`
            : err.code === 'LIMIT_UNEXPECTED_FILE'
              ? `Campo de archivo inesperado. Use el campo "${field}".`
              : err.message;
      }
      if (req.file) req.filePath = `/uploads/${folder}/${req.file.filename}`;
      if (!req.body) req.body = {};
      next();
    });
  };
}

/** Borra un archivo subido (ruta pública /uploads/...) sin lanzar errores. */
export function removeUpload(publicPath) {
  if (!publicPath || !publicPath.startsWith('/uploads/')) return;
  const abs = path.resolve('public', `.${publicPath}`);
  if (!abs.startsWith(UPLOAD_ROOT)) return;
  fs.promises.unlink(abs).catch(() => {});
}

/** Elimina el archivo recién subido en esta petición (cuando la operación falla). */
export function cleanupRequestUpload(req) {
  if (req?.filePath) {
    removeUpload(req.filePath);
    req.filePath = undefined;
  }
}
