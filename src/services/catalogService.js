import mongoose from 'mongoose';
import { Commerce, CommerceType, Category, Product, Favorite } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { parseListQuery, paginateFind, paginateAggregate } from '../utils/listQuery.js';
import { commerceTypeDto, commerceDto, productDto, toId } from '../utils/serializers.js';

/** Tipos de comercio activos (home del cliente): nombre e icono. */
export async function listActiveCommerceTypes(query) {
  const params = parseListQuery(query, {
    searchFields: ['name', 'description'],
    sortFields: { name: 'name', createdAt: 'createdAt' },
    defaultSortBy: 'name',
    defaultSortDirection: 'asc',
    defaultPageSize: 50,
  });
  return paginateFind(CommerceType, { isActive: true }, params, { mapper: (t) => commerceTypeDto(t) });
}

export async function getActiveCommerceType(id) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Tipo de comercio no encontrado');
  const type = await CommerceType.findOne({ _id: id, isActive: true }).lean();
  if (!type) throw AppError.notFound('Tipo de comercio no encontrado');
  return commerceTypeDto(type);
}

// Comercios activos = su usuario está activo y su tipo está activo
const activeCommercePipeline = [
  { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'userDoc' } },
  { $unwind: '$userDoc' },
  { $match: { 'userDoc.isActive': true } },
  { $lookup: { from: 'commercetypes', localField: 'commerceType', foreignField: '_id', as: 'typeDoc' } },
  { $unwind: '$typeDoc' },
  { $match: { 'typeDoc.isActive': true } },
];

/** Comercios activos filtrables por tipo y buscables por nombre; marca isFavorite para el cliente. */
export async function listActiveCommerces(query, clientId) {
  const params = parseListQuery(query, {
    searchFields: ['name'],
    filters: { commerceTypeId: { field: 'commerceType', type: 'objectId' } },
    sortFields: { name: 'name', createdAt: 'createdAt' },
    defaultSortBy: 'name',
    defaultSortDirection: 'asc',
    defaultPageSize: 12,
  });
  const page = await paginateAggregate(Commerce, activeCommercePipeline, params, {
    mapper: (c) => commerceDto(c, c.userDoc, { commerceType: { id: toId(c.typeDoc), name: c.typeDoc.name } }),
  });
  if (clientId && page.items.length) {
    const favs = await Favorite.find({ client: clientId, commerce: { $in: page.items.map((c) => c.id) } }).lean();
    const favSet = new Set(favs.map((f) => String(f.commerce)));
    page.items.forEach((c) => (c.isFavorite = favSet.has(c.id)));
  } else {
    page.items.forEach((c) => (c.isFavorite = false));
  }
  return page;
}

/** Obtiene un comercio activo o lanza 404. */
export async function getActiveCommerce(commerceId) {
  if (!mongoose.isValidObjectId(commerceId)) throw AppError.notFound('Comercio no encontrado');
  const commerce = await Commerce.findById(commerceId).populate('user').populate('commerceType').lean();
  if (!commerce || !commerce.user?.isActive || !commerce.commerceType?.isActive) {
    throw AppError.notFound('Comercio no encontrado o inactivo');
  }
  return commerce;
}

/** Catálogo agrupado por categorías: solo productos activos de un comercio activo. */
export async function getCatalog(commerceId, clientId) {
  const commerce = await getActiveCommerce(commerceId);
  const [categories, products, fav] = await Promise.all([
    Category.find({ commerce: commerce._id }).sort({ name: 1 }).lean(),
    Product.find({ commerce: commerce._id, isActive: true }).sort({ name: 1 }).lean(),
    clientId ? Favorite.exists({ client: clientId, commerce: commerce._id }) : null,
  ]);
  const groups = categories
    .map((cat) => ({
      category: { id: toId(cat), name: cat.name, description: cat.description },
      products: products.filter((p) => String(p.category) === String(cat._id)).map(productDto),
    }))
    .filter((g) => g.products.length > 0);

  return {
    commerce: commerceDto(commerce, commerce.user, { isFavorite: Boolean(fav) }),
    categories: groups,
  };
}
