import mongoose from 'mongoose';
import { CommerceType, Commerce, Category, Product, Order, Favorite, User, ORDER_STATUS } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { runInTransaction } from '../config/db.js';
import { removeUpload } from '../config/upload.js';
import { parseListQuery, paginateAggregate } from '../utils/listQuery.js';
import { commerceTypeDto } from '../utils/serializers.js';

const withCommerceCount = [
  { $lookup: { from: 'commerces', localField: '_id', foreignField: 'commerceType', as: 'commerces', pipeline: [{ $project: { _id: 1 } }] } },
  { $addFields: { commerceCount: { $size: '$commerces' } } },
  { $project: { commerces: 0 } },
];

export async function listCommerceTypes(query) {
  const params = parseListQuery(query, {
    searchFields: ['name', 'description'],
    filters: { isActive: { field: 'isActive', type: 'bool' } },
    sortFields: { name: 'name', createdAt: 'createdAt', commerceCount: 'commerceCount' },
    defaultSortBy: 'name',
    defaultSortDirection: 'asc',
    defaultPageSize: 20,
  });
  return paginateAggregate(CommerceType, withCommerceCount, params, {
    mapper: (t) => commerceTypeDto(t, { commerceCount: t.commerceCount }),
  });
}

/** Tipos activos para selects (registro de comercio). */
export async function listActiveTypesForSelect() {
  const types = await CommerceType.find({ isActive: true }).sort({ name: 1 }).lean();
  return types.map((t) => commerceTypeDto(t));
}

async function findType(id) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Tipo de comercio no encontrado');
  const type = await CommerceType.findById(id);
  if (!type) throw AppError.notFound('Tipo de comercio no encontrado');
  return type;
}

export async function getCommerceType(id) {
  const type = await findType(id);
  const commerceCount = await Commerce.countDocuments({ commerceType: type._id });
  return commerceTypeDto(type.toObject(), { commerceCount });
}

export async function createCommerceType({ name, description, isActive }, icon) {
  const type = await CommerceType.create({
    name,
    description: description || '',
    icon: icon || '',
    isActive: isActive === undefined ? true : isActive,
  });
  return commerceTypeDto(type.toObject(), { commerceCount: 0 });
}

export async function updateCommerceType(id, { name, description, isActive }, icon) {
  const type = await findType(id);
  type.name = name;
  if (description !== undefined) type.description = description;
  if (isActive !== undefined) type.isActive = isActive;
  let oldIcon = null;
  if (icon) {
    oldIcon = type.icon;
    type.icon = icon;
  }
  await type.save();
  if (oldIcon) removeUpload(oldIcon);
  return getCommerceType(id);
}

/**
 * Hard delete en cascada: elimina el tipo, sus comercios (perfil + usuario), categorías,
 * productos, pedidos y favoritos relacionados. Libera a los deliveries ocupados con esos pedidos.
 */
export async function deleteCommerceType(id) {
  const type = await findType(id);
  const commerces = await Commerce.find({ commerceType: type._id }, 'user logo').lean();
  const commerceIds = commerces.map((c) => c._id);
  const userIds = commerces.map((c) => c.user);
  const products = await Product.find({ commerce: { $in: commerceIds } }, 'image').lean();

  const summary = await runInTransaction(async (session) => {
    const busyDeliveries = await Order.distinct('delivery', {
      commerce: { $in: commerceIds },
      status: ORDER_STATUS.IN_PROGRESS,
      delivery: { $ne: null },
    }).session(session);
    if (busyDeliveries.length) {
      await User.updateMany({ _id: { $in: busyDeliveries } }, { $set: { isAvailable: true } }, { session });
    }
    const orders = await Order.deleteMany({ commerce: { $in: commerceIds } }, { session });
    const favorites = await Favorite.deleteMany({ commerce: { $in: commerceIds } }, { session });
    const productsDel = await Product.deleteMany({ commerce: { $in: commerceIds } }, { session });
    const categories = await Category.deleteMany({ commerce: { $in: commerceIds } }, { session });
    await Commerce.deleteMany({ _id: { $in: commerceIds } }, { session });
    await User.deleteMany({ _id: { $in: userIds } }, { session });
    await CommerceType.deleteOne({ _id: type._id }, { session });
    return {
      commerces: commerceIds.length,
      products: productsDel.deletedCount,
      categories: categories.deletedCount,
      orders: orders.deletedCount,
      favorites: favorites.deletedCount,
      releasedDeliveries: busyDeliveries.length,
    };
  });

  removeUpload(type.icon);
  commerces.forEach((c) => removeUpload(c.logo));
  products.forEach((p) => removeUpload(p.image));
  return summary;
}
