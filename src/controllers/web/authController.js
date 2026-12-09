import * as authService from '../../services/authService.js';
import * as commerceTypeService from '../../services/commerceTypeService.js';
import { ROLES } from '../../models/index.js';
import { HOME_BY_ROLE } from '../../middlewares/webAuth.js';
import { formAction } from '../../utils/webForm.js';
import { AppError } from '../../utils/AppError.js';

export const commerceTypeLocals = async () => ({ types: await commerceTypeService.listActiveTypesForSelect() });
const roleOptions = [
  { value: ROLES.CLIENT, label: 'Cliente' },
  { value: ROLES.DELIVERY, label: 'Delivery' },
];
export const registerLocals = () => ({ roles: roleOptions });
export const resetLocals = (req) => ({ token: req.params.token });

const regenerate = (req) => new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));

export const showLogin = (_req, res) => res.render('auth/login', { title: 'Iniciar sesión' });

export const login = formAction('auth/login', null, async (req, res) => {
  const { user, roleName } = await authService.login(req.body.userNameOrEmail, req.body.password);
  await regenerate(req); // evita fijación de sesión
  req.session.userId = String(user._id);
  req.session.cart = null;
  res.redirect(HOME_BY_ROLE[roleName]);
});

export const logout = (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('appcenar.sid');
    return res.redirect('/login');
  });
};

export const showRegister = (_req, res) => res.render('auth/register', { title: 'Registro', ...registerLocals() });

export const register = formAction('auth/register', registerLocals, async (req, res) => {
  await authService.registerUser(req.body.role, req.body, req.filePath);
  req.flash('success', 'Registro exitoso. Revise su correo para activar la cuenta antes de iniciar sesión.');
  res.redirect('/login');
});

export const showRegisterCommerce = async (_req, res) =>
  res.render('auth/register-commerce', { title: 'Registro de comercio', ...(await commerceTypeLocals()) });

export const registerCommerce = formAction('auth/register-commerce', commerceTypeLocals, async (req, res) => {
  await authService.registerCommerce(req.body, req.filePath);
  req.flash('success', 'Comercio registrado. Revise su correo para activar la cuenta antes de iniciar sesión.');
  res.redirect('/login');
});

export const showForgot = (_req, res) => res.render('auth/forgot-password', { title: 'Restablecer contraseña' });

export const forgot = async (req, res) => {
  await authService.forgotPassword(req.body.userNameOrEmail);
  req.flash('success', 'Si el usuario o correo existe, se envió un enlace para restablecer la contraseña.');
  res.redirect('/login');
};

export const showReset = async (req, res) => {
  try {
    await authService.assertResetTokenValid(req.params.token);
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    req.flash('error', err.message);
    return res.redirect('/login');
  }
  return res.render('auth/reset-password', { title: 'Nueva contraseña', token: req.params.token });
};

export const reset = formAction('auth/reset-password', resetLocals, async (req, res) => {
  await authService.resetPassword(req.params.token, req.body.password);
  req.flash('success', 'Contraseña actualizada. Ya puede iniciar sesión.');
  res.redirect('/login');
});

export const activate = async (req, res) => {
  try {
    await authService.confirmEmail(req.params.token);
    req.flash('success', 'Cuenta activada correctamente. Ya puede iniciar sesión.');
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    req.flash('error', err.message);
  }
  res.redirect('/login');
};
