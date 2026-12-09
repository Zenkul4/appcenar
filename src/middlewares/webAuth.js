import { User, Commerce, ROLES } from '../models/index.js';
import { getRoleName } from '../utils/roles.js';

export const HOME_BY_ROLE = {
  [ROLES.CLIENT]: '/client',
  [ROLES.COMMERCE]: '/commerce',
  [ROLES.DELIVERY]: '/delivery',
  [ROLES.ADMIN]: '/admin',
};

/**
 * Carga el usuario de la sesión en cada petición (valida que exista y siga activo).
 * Así un usuario inactivado o eliminado pierde el acceso aunque conozca la URL.
 */
export async function loadSessionUser(req, res, next) {
  res.locals.currentUser = null;
  const userId = req.session?.userId;
  if (!userId) return next();

  const user = await User.findById(userId).lean();
  if (!user || !user.isActive) {
    delete req.session.userId;
    delete req.session.cart;
    req.flash('error', 'Su sesión terminó porque la cuenta no está disponible o fue inactivada.');
    return next();
  }
  const role = await getRoleName(user.role);
  const current = {
    id: String(user._id),
    role,
    firstName: user.firstName,
    lastName: user.lastName,
    userName: user.userName,
    email: user.email,
    profileImage: user.profileImage,
    home: HOME_BY_ROLE[role],
    isClient: role === ROLES.CLIENT,
    isCommerce: role === ROLES.COMMERCE,
    isDelivery: role === ROLES.DELIVERY,
    isAdmin: role === ROLES.ADMIN,
  };
  if (role === ROLES.COMMERCE) {
    const commerce = await Commerce.findOne({ user: user._id }, 'name logo').lean();
    current.commerceId = commerce ? String(commerce._id) : null;
    current.commerceName = commerce?.name;
    current.profileImage = commerce?.logo;
  }
  req.currentUser = current;
  res.locals.currentUser = current;
  return next();
}

/** Rutas protegidas: sin sesión activa redirige al login. */
export function requireAuth(req, res, next) {
  if (!req.currentUser) {
    req.flash('error', 'Debe iniciar sesión para acceder.');
    return res.redirect('/login');
  }
  return next();
}

/** Rutas por rol: si el rol no corresponde muestra 403. */
export const requireRole = (role) => (req, res, next) => {
  if (!req.currentUser) return res.redirect('/login');
  if (req.currentUser.role !== role) {
    return res.status(403).render('errors/error', {
      title: 'Acceso denegado',
      status: 403,
      message: 'No tiene permisos para acceder a esta sección.',
    });
  }
  return next();
};

/** Login/registro: si ya hay sesión redirige automáticamente al home del rol. */
export function redirectIfAuthenticated(req, res, next) {
  if (req.currentUser) return res.redirect(req.currentUser.home);
  return next();
}
