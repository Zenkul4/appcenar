import mongoose from 'mongoose';
import { Product, Category } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { removeUpload } from '../config/upload.js';
import { parseListQuery, paginateFind } from '../utils/listQuery.js';
import { productDto } from '../utils/serializers.js';

export async function listProducts(commerceId, query) {
  const params = parseListQuery(query, {
    searchFields: ['name', 'description'],
    filters: {
      categoryId: { field: 'category', type: 'objectId' },
      isActive: { field: 'isActive', type: 'bool' },
    },
    sortFields: { name: 'name', price: 'price', createdAt: 'createdAt' },
    defaultSortBy: 'createdAt',
    defaultSortDirection: 'desc',
    defaultPageSize: 20,
  });
  return paginateFind(Product, { commerce: commerceId }, params, {
    populate: { path: 'category', select: 'name' },
    mapper: productDto,
  });
}

async function findOwned(commerceId, id) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Producto no encontrado');
  const product = await Product.findOne({ _id: id, commerce: commerceId });
  if (!product) throw AppError.notFound('Producto no encontrado');
  return product;
}

/** categoryId debe pertenecer al commerce autenticado. */
async function assertOwnCategory(commerceId, categoryId) {
  const ok =
    mongoose.isValidObjectId(categoryId) && (await Category.exists({ _id: categoryId, commerce: commerceId }));
  if (!ok) {
    throw AppError.badRequest('La categoría no existe o no pertenece a su comercio', [
      { field: 'categoryId', message: 'Seleccione una de sus categorías' },
    ]);
  }
}

export async function getProduct(commerceId, id) {
  const product = await findOwned(commerceId, id);
  await product.populate('category', 'name');
  return productDto(product.toObject());
}

export async function createProduct(commerceId, data, image) {
  await assertOwnCategory(commerceId, data.categoryId);
  const product = await Product.create({
    commerce: commerceId,
    category: data.categoryId,
    name: data.name,
    description: data.description,
    price: Number(data.price),
    image,
    isActive: data.isActive === undefined ? true : data.isActive,
  });
  return getProduct(commerceId, product._id);
}

export async function updateProduct(commerceId, id, data, image) {
  const product = await findOwned(commerceId, id);
  await assertOwnCategory(commerceId, data.categoryId);
  product.name = data.name;
  product.description = data.description;
  product.price = Number(data.price);
  product.category = data.categoryId;
  if (data.isActive !== undefined) product.isActive = data.isActive;
  let oldImage = null;
  if (image) {
    oldImage = product.image;
    product.image = image;
  }
  await product.save();
  if (oldImage) removeUpload(oldImage);
  return getProduct(commerceId, id);
}

export async function deleteProduct(commerceId, id) {
  const product = await findOwned(commerceId, id);
  await product.deleteOne();
  removeUpload(product.image);
}
