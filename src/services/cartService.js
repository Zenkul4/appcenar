// Carrito de la web: vive en la sesión del cliente ({ commerceId, productIds }).
// Solo admite un producto de cada tipo y de un único comercio.
import mongoose from 'mongoose';
import { Product } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { productDto } from '../utils/serializers.js';
import { round2 } from '../utils/tokens.js';
import { getActiveCommerce } from './catalogService.js';

export const emptyCart = () => ({ commerceId: null, productIds: [] });

/** Agrega un producto activo del comercio; si el carrito era de otro comercio se reinicia. */
export async function addToCart(cart, commerceId, productId) {
  await getActiveCommerce(commerceId);
  if (!mongoose.isValidObjectId(productId)) throw AppError.notFound('Producto no encontrado');
  const product = await Product.exists({ _id: productId, commerce: commerceId, isActive: true });
  if (!product) throw AppError.notFound('Producto no disponible');

  const current = cart && cart.commerceId === String(commerceId) ? cart : { commerceId: String(commerceId), productIds: [] };
  if (!current.productIds.includes(String(productId))) current.productIds.push(String(productId));
  return current;
}

export function removeFromCart(cart, productId) {
  if (!cart) return emptyCart();
  return { ...cart, productIds: cart.productIds.filter((id) => id !== String(productId)) };
}

/** Productos del carrito (solo los que siguen activos) con su subtotal. */
export async function getCartDetails(cart, commerceId) {
  if (!cart || !cart.productIds.length || (commerceId && cart.commerceId !== String(commerceId))) {
    return { commerceId: commerceId ? String(commerceId) : null, items: [], subtotal: 0, count: 0, productIds: [] };
  }
  const products = await Product.find({ _id: { $in: cart.productIds }, commerce: cart.commerceId, isActive: true }).lean();
  const items = products.map(productDto);
  const subtotal = round2(items.reduce((sum, p) => sum + p.price, 0));
  return { commerceId: cart.commerceId, items, subtotal, count: items.length, productIds: items.map((p) => p.id) };
}
