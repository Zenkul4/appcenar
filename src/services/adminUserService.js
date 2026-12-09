import mongoose from 'mongoose';
import { User, Commerce, ROLES, ORDER_STATUS } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getRoleId, getRoleName } from '../utils/roles.js';
import { parseListQuery, paginateAggregate, paginateFind } from '../utils/listQuery.js';
import { userDto, commerceDto, toId } from '../utils/serializers.js';
import { assertUniqueUser } from './userService.js';
import { hashPassword } from './authService.js';

const HIDDEN = { password: 0, activationToken: 0, resetToken: 0 };
const USER_SORTS = {
  firstName: 'firstName',
  lastName: 'lastName',
  userName: 'userName',
  email: 'email',
  createdAt: 'createdAt',
  isActive: 'isActive',
};
const STATUS_FILTER = { isActive: { field: 'isActive', type: 'bool' } };

const countLookup = (foreignField, as, extraMatch = {}) => ({
  $lookup: {
    from: 'orders',
    localField: '_id',
    foreignField,
    as,
    pipeline: [{ $match: extraMatch }, { $project: { _id: 1 } }],
  },
});

/** Clientes: nombre, apellido, cantidad de pedidos, teléfono, correo y estado. */
export async function listClients(query) {
  const role = await getRoleId(ROLES.CLIENT);
  const params = parseListQuery(query, {
    searchFields: ['firstName', 'lastName', 'userName', 'email', 'phone'],
    filters: STATUS_FILTER,
    sortFields: { ...USER_SORTS, orderCount: 'orderCount' },
  });
  const pipeline = [
    { $match: { role } },
    countLookup('client', 'orders'),
    { $addFields: { orderCount: { $size: '$orders' } } },
    { $project: { orders: 0, ...HIDDEN } },
  ];
  return paginateAggregate(User, pipeline, params, {
    mapper: (u) => ({ ...userDto(u, ROLES.CLIENT), orderCount: u.orderCount }),
  });
}

/** Deliveries: nombre, apellido, pedidos entregados, teléfono, correo, estado y disponibilidad. */
export async function listDeliveries(query) {
  const role = await getRoleId(ROLES.DELIVERY);
  const params = parseListQuery(query, {
    searchFields: ['firstName', 'lastName', 'userName', 'email', 'phone'],
    filters: { ...STATUS_FILTER, isAvailable: { field: 'isAvailable', type: 'bool' } },
    sortFields: { ...USER_SORTS, deliveredCount: 'deliveredCount' },
  });
  const pipeline = [
    { $match: { role } },
    countLookup('delivery', 'delivered', { status: ORDER_STATUS.COMPLETED }),
    { $addFields: { deliveredCount: { $size: '$delivered' } } },
    { $project: { delivered: 0, ...HIDDEN } },
  ];
  return paginateAggregate(User, pipeline, params, {
    mapper: (u) => ({ ...userDto(u, ROLES.DELIVERY), deliveredCount: u.deliveredCount, isAvailable: u.isAvailable }),
  });
}

/** Comercios: nombre, logo, cantidad de pedidos, teléfono, horario, correo y estado. */
export async function listCommerces(query) {
  const params = parseListQuery(query, {
    searchFields: ['name', 'userDoc.email', 'userDoc.phone', 'userDoc.userName'],
    filters: {
      isActive: { field: 'userDoc.isActive', type: 'bool' },
      commerceTypeId: { field: 'commerceType', type: 'objectId' },
    },
    sortFields: { name: 'name', createdAt: 'createdAt', orderCount: 'orderCount', isActive: 'userDoc.isActive' },
  });
  const pipeline = [
    { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'userDoc' } },
    { $unwind: '$userDoc' },
    { $lookup: { from: 'commercetypes', localField: 'commerceType', foreignField: '_id', as: 'typeDoc' } },
    { $unwind: { path: '$typeDoc', preserveNullAndEmptyArrays: true } },
    { $lookup: { from: 'orders', localField: '_id', foreignField: 'commerce', as: 'orders', pipeline: [{ $project: { _id: 1 } }] } },
    { $addFields: { orderCount: { $size: '$orders' } } },
    { $project: { orders: 0 } },
  ];
  return paginateAggregate(Commerce, pipeline, params, {
    mapper: (c) =>
      commerceDto(c, c.userDoc, {
        orderCount: c.orderCount,
        commerceType: c.typeDoc ? { id: toId(c.typeDoc), name: c.typeDoc.name } : null,
      }),
  });
}

/** Administradores; indica cuáles no se pueden editar (el admin por defecto y el usuario actual). */
export async function listAdmins(query, currentUserId) {
  const role = await getRoleId(ROLES.ADMIN);
  const params = parseListQuery(query, {
    searchFields: ['firstName', 'lastName', 'userName', 'email', 'idCard', 'phone'],
    filters: STATUS_FILTER,
    sortFields: USER_SORTS,
  });
  return paginateFind(User, { role }, params, {
    mapper: (u) => {
      const isCurrentUser = String(u._id) === String(currentUserId);
      return { ...userDto(u, ROLES.ADMIN), isCurrentUser, canEdit: !u.isDefaultAdmin && !isCurrentUser };
    },
  });
}

/** Reglas: nadie modifica al admin por defecto; el admin autenticado no se modifica a sí mismo. */
function assertEditable(target, currentUserId) {
  if (target.isDefaultAdmin) throw AppError.forbidden('El administrador por defecto no puede ser modificado');
  if (String(target._id) === String(currentUserId)) {
    throw AppError.forbidden('No puede editar ni cambiar el estado de su propio usuario');
  }
}

async function findAdmin(id) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Administrador no encontrado');
  const user = await User.findById(id);
  if (!user || (await getRoleName(user.role)) !== ROLES.ADMIN) throw AppError.notFound('Administrador no encontrado');
  return user;
}

export async function getAdmin(id) {
  const user = await findAdmin(id);
  return userDto(user.toObject(), ROLES.ADMIN);
}

export async function createAdmin(data) {
  await assertUniqueUser(data);
  const user = await User.create({
    firstName: data.firstName,
    lastName: data.lastName,
    userName: data.userName,
    email: data.email,
    password: await hashPassword(data.password),
    phone: data.phone || '',
    idCard: data.idCard || '',
    role: await getRoleId(ROLES.ADMIN),
    isActive: true,
  });
  return userDto(user.toObject(), ROLES.ADMIN);
}

export async function updateAdmin(id, data, currentUserId) {
  const user = await findAdmin(id);
  assertEditable(user, currentUserId);
  await assertUniqueUser({ userName: data.userName, email: data.email }, user._id);
  for (const field of ['firstName', 'lastName', 'userName', 'email', 'phone', 'idCard']) {
    if (data[field] !== undefined) user[field] = data[field];
  }
  if (data.password) user.password = await hashPassword(data.password);
  await user.save();
  return userDto(user.toObject(), ROLES.ADMIN);
}

/** Activa/inactiva clientes, deliveries, comercios y admins editables. */
export async function updateUserStatus(id, isActive, currentUserId) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Usuario no encontrado');
  const user = await User.findById(id);
  if (!user) throw AppError.notFound('Usuario no encontrado');
  assertEditable(user, currentUserId);
  user.isActive = Boolean(isActive);
  if (user.isActive) {
    // Si el admin lo activa manualmente, el token de activación pendiente ya no es necesario
    user.activationToken = null;
    user.activationTokenExpires = null;
  }
  await user.save();
  const role = await getRoleName(user.role);
  return userDto(user.toObject(), role);
}
