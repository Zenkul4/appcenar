import mongoose from 'mongoose';
import { Category, Product } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { runInTransaction } from '../config/db.js';
import { removeUpload } from '../config/upload.js';
import { parseListQuery, paginateAggregate } from '../utils/listQuery.js';
import { categoryDto } from '../utils/serializers.js';

const withProductCount = [
  { $lookup: { from: 'products', localField: '_id', foreignField: 'category', as: 'products', pipeline: [{ $project: { _id: 1 } }] } },
  { $addFields: { productCount: { $size: '$products' } } },
  { $project: { products: 0 } },
];

/** Categorías del commerce autenticado con la cantidad de productos asociados. */
export async function listCategories(commerceId, query) {
  const params = parseListQuery(query, {
    searchFields: ['name', 'description'],
    sortFields: { name: 'name', createdAt: 'createdAt', productCount: 'productCount' },
    defaultSortBy: 'name',
    defaultSortDirection: 'asc',
    defaultPageSize: 20,
  });
  const pipeline = [{ $match: { commerce: new mongoose.Types.ObjectId(String(commerceId)) } }, ...withProductCount];
  return paginateAggregate(Category, pipeline, params, { mapper: (c) => categoryDto(c) });
}

export async function listAllCategories(commerceId) {
  const items = await Category.find({ commerce: commerceId }).sort({ name: 1 }).lean();
  return items.map((c) => categoryDto(c));
}

/** Solo el commerce dueño puede ver/administrar sus categorías (las ajenas dan 404). */
async function findOwned(commerceId, id) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Categoría no encontrada');
  const category = await Category.findOne({ _id: id, commerce: commerceId });
  if (!category) throw AppError.notFound('Categoría no encontrada');
  return category;
}

export async function getCategory(commerceId, id) {
  const category = await findOwned(commerceId, id);
  const productCount = await Product.countDocuments({ category: category._id });
  return categoryDto({ ...category.toObject(), productCount });
}

export async function createCategory(commerceId, { name, description }) {
  const category = await Category.create({ commerce: commerceId, name, description });
  return categoryDto({ ...category.toObject(), productCount: 0 });
}

export async function updateCategory(commerceId, id, { name, description }) {
  const category = await findOwned(commerceId, id);
  category.name = name;
  category.description = description;
  await category.save();
  return getCategory(commerceId, id);
}

/**
 * Elimina la categoría y, para mantener la integridad, sus productos.
 * Los pedidos existentes no se afectan porque guardan una copia de cada producto.
 */
export async function deleteCategory(commerceId, id) {
  const category = await findOwned(commerceId, id);
  const products = await Product.find({ category: category._id }, 'image').lean();
  await runInTransaction(async (session) => {
    await Product.deleteMany({ category: category._id }, { session });
    await Category.deleteOne({ _id: category._id }, { session });
  });
  products.forEach((p) => removeUpload(p.image));
  return { deletedProducts: products.length };
}
