import mongoose from 'mongoose';
import { Favorite, Commerce } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { parseListQuery, paginateAggregate } from '../utils/listQuery.js';
import { commerceDto, toId } from '../utils/serializers.js';

/** Comercios favoritos (activos) del cliente autenticado. */
export async function listFavorites(clientId, query) {
  const params = parseListQuery(query, {
    searchFields: ['commerceDoc.name'],
    sortFields: { createdAt: 'createdAt', name: 'commerceDoc.name' },
    defaultSortBy: 'createdAt',
    defaultSortDirection: 'desc',
    defaultPageSize: 12,
  });
  const pipeline = [
    { $match: { client: new mongoose.Types.ObjectId(String(clientId)) } },
    { $lookup: { from: 'commerces', localField: 'commerce', foreignField: '_id', as: 'commerceDoc' } },
    { $unwind: '$commerceDoc' },
    { $lookup: { from: 'users', localField: 'commerceDoc.user', foreignField: '_id', as: 'userDoc' } },
    { $unwind: '$userDoc' },
    { $match: { 'userDoc.isActive': true } },
  ];
  return paginateAggregate(Favorite, pipeline, params, {
    mapper: (f) => ({
      id: toId(f),
      commerceId: toId(f.commerce),
      createdAt: f.createdAt,
      commerce: commerceDto(f.commerceDoc, f.userDoc, { isFavorite: true }),
    }),
  });
}

/** Agrega un comercio a favoritos: debe existir, estar activo y no estar duplicado. */
export async function addFavorite(clientId, commerceId) {
  if (!mongoose.isValidObjectId(commerceId)) throw AppError.notFound('El comercio no existe');
  const commerce = await Commerce.findById(commerceId).populate('user', 'isActive').lean();
  if (!commerce) throw AppError.notFound('El comercio no existe');
  if (!commerce.user?.isActive) throw AppError.badRequest('El comercio no está activo');
  if (await Favorite.exists({ client: clientId, commerce: commerceId })) {
    throw AppError.conflict('El comercio ya está en sus favoritos');
  }
  try {
    const fav = await Favorite.create({ client: clientId, commerce: commerceId });
    return { id: toId(fav), commerceId: String(commerceId), createdAt: fav.createdAt };
  } catch (err) {
    if (err.code === 11000) throw AppError.conflict('El comercio ya está en sus favoritos');
    throw err;
  }
}

export async function removeFavorite(clientId, commerceId) {
  if (!mongoose.isValidObjectId(commerceId)) throw AppError.notFound('El favorito no existe');
  const result = await Favorite.deleteOne({ client: clientId, commerce: commerceId });
  if (result.deletedCount === 0) throw AppError.notFound('El comercio no está en sus favoritos');
}

/** Web: el corazón alterna entre marcar y desmarcar. Devuelve true si quedó como favorito. */
export async function toggleFavorite(clientId, commerceId) {
  if (mongoose.isValidObjectId(commerceId) && (await Favorite.exists({ client: clientId, commerce: commerceId }))) {
    await removeFavorite(clientId, commerceId);
    return false;
  }
  await addFavorite(clientId, commerceId);
  return true;
}
