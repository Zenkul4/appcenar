import { User, Commerce, ROLES } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getRoleName } from '../utils/roles.js';
import { userDto, commerceDto } from '../utils/serializers.js';
import { removeUpload } from '../config/upload.js';
import { assertUniqueUser } from './userService.js';

/** Perfil del usuario autenticado. Commerce incluye su comercio; Delivery incluye isAvailable. */
export async function getProfile(userId) {
  const user = await User.findById(userId).lean();
  if (!user) throw AppError.notFound('Usuario no encontrado');
  const role = await getRoleName(user.role);
  const profile = userDto(user, role);
  if (role === ROLES.DELIVERY) profile.isAvailable = user.isAvailable;
  if (role === ROLES.COMMERCE) {
    const commerce = await Commerce.findOne({ user: userId }).populate('commerceType', 'name').lean();
    profile.commerce = commerceDto(commerce, user);
  }
  return profile;
}

/** Actualiza el perfil según el rol (Client/Delivery/Admin: nombre, apellido, teléfono, foto; Commerce: correo, teléfono, horario, logo). */
export async function updateProfile(userId, data, filePath) {
  const user = await User.findById(userId);
  if (!user) throw AppError.notFound('Usuario no encontrado');
  const role = await getRoleName(user.role);

  if (role === ROLES.COMMERCE) {
    const commerce = await Commerce.findOne({ user: userId });
    if (!commerce) throw AppError.notFound('Comercio no encontrado');
    if (data.email !== undefined) {
      await assertUniqueUser({ email: data.email }, userId);
      user.email = data.email;
    }
    if (data.phone !== undefined) user.phone = data.phone;
    if (data.openingTime !== undefined) commerce.openingTime = data.openingTime;
    if (data.closingTime !== undefined) commerce.closingTime = data.closingTime;
    let oldLogo = null;
    if (filePath) {
      oldLogo = commerce.logo;
      commerce.logo = filePath;
    }
    await user.save();
    await commerce.save();
    if (oldLogo) removeUpload(oldLogo);
  } else {
    if (data.firstName !== undefined) user.firstName = data.firstName;
    if (data.lastName !== undefined) user.lastName = data.lastName;
    if (data.phone !== undefined) user.phone = data.phone;
    let oldImage = null;
    if (filePath) {
      oldImage = user.profileImage;
      user.profileImage = filePath;
    }
    await user.save();
    if (oldImage) removeUpload(oldImage);
  }
  return getProfile(userId);
}
