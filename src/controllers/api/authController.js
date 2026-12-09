import * as authService from '../../services/authService.js';
import { ROLES } from '../../models/index.js';
import { userDto, commerceDto } from '../../utils/serializers.js';

const REGISTERED_MSG = 'Usuario registrado. Se envió un correo para activar la cuenta.';

export async function login(req, res) {
  const { user, roleName } = await authService.login(req.body.userNameOrEmail, req.body.password);
  res.json(authService.issueJwt(user, roleName));
}

export async function registerClient(req, res) {
  const user = await authService.registerUser(ROLES.CLIENT, req.body, req.filePath);
  res.status(201).json({ message: REGISTERED_MSG, user: userDto(user.toObject(), ROLES.CLIENT) });
}

export async function registerDelivery(req, res) {
  const user = await authService.registerUser(ROLES.DELIVERY, req.body, req.filePath);
  res
    .status(201)
    .json({ message: REGISTERED_MSG, user: { ...userDto(user.toObject(), ROLES.DELIVERY), isAvailable: user.isAvailable } });
}

export async function registerCommerce(req, res) {
  const { user, commerce } = await authService.registerCommerce(req.body, req.filePath);
  res.status(201).json({
    message: REGISTERED_MSG,
    user: userDto(user.toObject(), ROLES.COMMERCE),
    commerce: commerceDto(commerce.toObject(), user),
  });
}

export async function confirmEmail(req, res) {
  await authService.confirmEmail(req.body.token);
  res.json({ message: 'Cuenta confirmada correctamente. Ya puede iniciar sesión.' });
}

export async function forgotPassword(req, res) {
  await authService.forgotPassword(req.body.userNameOrEmail);
  res.json({ message: 'Si el usuario existe, se envió un correo con el enlace para restablecer la contraseña.' });
}

export async function resetPassword(req, res) {
  await authService.resetPassword(req.body.token, req.body.password);
  res.json({ message: 'Contraseña restablecida correctamente.' });
}
