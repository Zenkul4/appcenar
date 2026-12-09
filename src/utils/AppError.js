/**
 * Error de negocio con código HTTP. Los controladores de la API lo convierten en JSON
 * y los de la web en un mensaje para el usuario.
 * errors: [{ field, message }] para errores asociados a campos.
 */
export class AppError extends Error {
  constructor(status, message, errors = [], code = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.errors = errors;
    this.code = code;
  }

  static badRequest(message, errors) {
    return new AppError(400, message, errors);
  }
  static unauthorized(message = 'No autenticado', code) {
    return new AppError(401, message, [], code);
  }
  static forbidden(message = 'No tiene permisos para realizar esta acción') {
    return new AppError(403, message);
  }
  static notFound(message = 'Recurso no encontrado') {
    return new AppError(404, message);
  }
  static conflict(message, errors) {
    return new AppError(409, message, errors);
  }
}
