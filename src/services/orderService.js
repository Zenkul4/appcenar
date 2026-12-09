import mongoose from 'mongoose';
import { Order, ORDER_STATUS, Product, Address, Commerce, User, ROLES } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { runInTransaction } from '../config/db.js';
import { parseListQuery, paginateFind } from '../utils/listQuery.js';
import { orderSummaryDto, orderDetailDto } from '../utils/serializers.js';
import { round2 } from '../utils/tokens.js';
import { getRoleId } from '../utils/roles.js';
import { getCurrentItbis } from './configurationService.js';

const LIST_OPTIONS = {
  searchFields: ['items.name'],
  filters: { status: { field: 'status', type: 'enum', values: Object.values(ORDER_STATUS) } },
  sortFields: { createdAt: 'createdAt', total: 'total', status: 'status' },
  defaultSortBy: 'createdAt',
  defaultSortDirection: 'desc', // del más reciente al más antiguo
  defaultPageSize: 10,
};

const POPULATE_COMMERCE = { path: 'commerce', select: 'name logo' };

/** subtotal = Σ(price × quantity); ITBIS = subtotal × (itbis / 100); total = subtotal + ITBIS. */
export function calculateTotals(lines, itbisPercentage) {
  const subtotal = round2(lines.reduce((sum, l) => sum + l.price * l.quantity, 0));
  const itbisAmount = round2((subtotal * itbisPercentage) / 100);
  return { subtotal, itbisPercentage, itbisAmount, total: round2(subtotal + itbisAmount) };
}

/** Crea un pedido Pending a partir de la dirección y los productos seleccionados. */
export async function createOrder(clientId, { addressId, items }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw AppError.badRequest('El pedido debe contener al menos un producto', [
      { field: 'items', message: 'Debe existir al menos un item' },
    ]);
  }

  // Normaliza los items (si un producto se repite se suman las cantidades)
  const quantities = new Map();
  items.forEach((item, index) => {
    const productId = String(item?.productId ?? '');
    const quantity = Number(item?.quantity);
    if (!mongoose.isValidObjectId(productId)) {
      throw AppError.badRequest('productId inválido', [{ field: `items[${index}].productId`, message: 'Id de producto inválido' }]);
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw AppError.badRequest('La cantidad debe ser mayor que 0', [
        { field: `items[${index}].quantity`, message: 'quantity debe ser un entero mayor que 0' },
      ]);
    }
    quantities.set(productId, (quantities.get(productId) || 0) + quantity);
  });

  // La dirección debe existir y pertenecer al cliente autenticado
  if (!mongoose.isValidObjectId(addressId)) throw AppError.notFound('Dirección no encontrada');
  const address = await Address.findById(addressId).lean();
  if (!address) throw AppError.notFound('Dirección no encontrada');
  if (String(address.client) !== String(clientId)) {
    throw AppError.badRequest('La dirección no pertenece al cliente autenticado', [
      { field: 'addressId', message: 'Seleccione una de sus direcciones' },
    ]);
  }

  // Todos los productos deben existir, estar activos y ser del mismo comercio
  const products = await Product.find({ _id: { $in: [...quantities.keys()] } }).lean();
  if (products.length !== quantities.size) throw AppError.notFound('Uno o más productos no existen');
  const commerceIds = new Set(products.map((p) => String(p.commerce)));
  if (commerceIds.size > 1) {
    throw AppError.badRequest('Todos los productos del pedido deben pertenecer al mismo comercio', [
      { field: 'items', message: 'No se pueden mezclar productos de comercios distintos' },
    ]);
  }
  const inactive = products.filter((p) => !p.isActive);
  if (inactive.length) {
    throw AppError.badRequest(`Producto no disponible: ${inactive.map((p) => p.name).join(', ')}`);
  }
  const commerceId = [...commerceIds][0];
  const commerce = await Commerce.findById(commerceId).populate('user', 'isActive').lean();
  if (!commerce?.user?.isActive) throw AppError.badRequest('El comercio no está activo');

  const itbis = await getCurrentItbis();
  const orderItems = products.map((p) => {
    const quantity = quantities.get(String(p._id));
    return { product: p._id, name: p.name, image: p.image, price: p.price, quantity, lineTotal: round2(p.price * quantity) };
  });
  const totals = calculateTotals(orderItems, itbis);

  const order = await Order.create({
    client: clientId,
    commerce: commerceId,
    address: address._id,
    addressSnapshot: {
      label: address.label,
      street: address.street,
      sector: address.sector,
      city: address.city,
      reference: address.reference,
    },
    items: orderItems,
    ...totals,
    status: ORDER_STATUS.PENDING,
  });
  await order.populate(POPULATE_COMMERCE);
  return orderDetailDto(order.toObject());
}

// ---------- Client ----------
export async function listClientOrders(clientId, query) {
  const params = parseListQuery(query, LIST_OPTIONS);
  return paginateFind(Order, { client: clientId }, params, { populate: POPULATE_COMMERCE, mapper: orderSummaryDto });
}

export async function getClientOrder(clientId, id) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Pedido no encontrado');
  const order = await Order.findOne({ _id: id, client: clientId })
    .populate(POPULATE_COMMERCE)
    .populate('delivery', 'firstName lastName phone')
    .lean();
  if (!order) throw AppError.notFound('Pedido no encontrado');
  return orderDetailDto(order);
}

// ---------- Commerce ----------
export async function listCommerceOrders(commerceId, query) {
  const params = parseListQuery(query, LIST_OPTIONS);
  return paginateFind(Order, { commerce: commerceId }, params, { populate: POPULATE_COMMERCE, mapper: orderSummaryDto });
}

export async function getCommerceOrder(commerceId, id) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Pedido no encontrado');
  const order = await Order.findOne({ _id: id, commerce: commerceId })
    .populate(POPULATE_COMMERCE)
    .populate('client', 'firstName lastName phone')
    .populate('delivery', 'firstName lastName phone')
    .lean();
  if (!order) throw AppError.notFound('Pedido no encontrado');
  return orderDetailDto(order, { extra: { canAssignDelivery: order.status === ORDER_STATUS.PENDING } });
}

/**
 * Asigna automáticamente el primer delivery activo y disponible.
 * Pedido: Pending -> InProgress. Delivery: disponible -> ocupado.
 */
export async function assignDelivery(orderId, commerceId) {
  if (!mongoose.isValidObjectId(orderId)) throw AppError.notFound('Pedido no encontrado');
  const order = await Order.findById(orderId).lean();
  if (!order) throw AppError.notFound('Pedido no encontrado');
  if (String(order.commerce) !== String(commerceId)) {
    throw AppError.forbidden('Solo el comercio dueño del pedido puede asignarle un delivery');
  }
  if (order.status !== ORDER_STATUS.PENDING) {
    throw AppError.badRequest('Solo se puede asignar delivery a pedidos en estado Pending');
  }
  const deliveryRoleId = await getRoleId(ROLES.DELIVERY);

  await runInTransaction(async (session) => {
    // Un delivery no puede tener otro pedido InProgress
    const busy = await Order.distinct('delivery', { status: ORDER_STATUS.IN_PROGRESS, delivery: { $ne: null } }).session(
      session
    );
    const delivery = await User.findOneAndUpdate(
      { role: deliveryRoleId, isActive: true, isAvailable: true, _id: { $nin: busy } },
      { $set: { isAvailable: false } },
      { sort: { createdAt: 1 }, returnDocument: 'after', session }
    );
    if (!delivery) throw AppError.conflict('No hay delivery disponible en este momento, intente más tarde');

    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: ORDER_STATUS.PENDING },
      { $set: { status: ORDER_STATUS.IN_PROGRESS, delivery: delivery._id, assignedAt: new Date() } },
      { returnDocument: 'after', session }
    );
    if (!updated) {
      if (!session) await User.updateOne({ _id: delivery._id }, { $set: { isAvailable: true } });
      throw AppError.badRequest('El pedido ya no está pendiente');
    }
  });
  return getCommerceOrder(commerceId, orderId);
}

// ---------- Delivery ----------
export async function listDeliveryOrders(deliveryId, query) {
  const params = parseListQuery(query, LIST_OPTIONS);
  return paginateFind(Order, { delivery: deliveryId }, params, { populate: POPULATE_COMMERCE, mapper: orderSummaryDto });
}

/** La dirección de entrega solo se muestra mientras el pedido está InProgress. */
export async function getDeliveryOrder(deliveryId, id) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Pedido no encontrado');
  const order = await Order.findOne({ _id: id, delivery: deliveryId })
    .populate(POPULATE_COMMERCE)
    .populate('client', 'firstName lastName phone')
    .lean();
  if (!order) throw AppError.notFound('Pedido no encontrado');
  const inProgress = order.status === ORDER_STATUS.IN_PROGRESS;
  return orderDetailDto(order, { includeAddress: inProgress, extra: { canComplete: inProgress } });
}

/** Completa un pedido InProgress y libera al delivery asignado. */
export async function completeOrder(orderId, deliveryId) {
  if (!mongoose.isValidObjectId(orderId)) throw AppError.notFound('Pedido no encontrado');
  const order = await Order.findById(orderId).lean();
  if (!order) throw AppError.notFound('Pedido no encontrado');
  if (String(order.delivery) !== String(deliveryId)) {
    throw AppError.forbidden('Solo el delivery asignado puede completar este pedido');
  }
  if (order.status !== ORDER_STATUS.IN_PROGRESS) {
    throw AppError.badRequest('Solo se pueden completar pedidos en estado InProgress');
  }
  await runInTransaction(async (session) => {
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: ORDER_STATUS.IN_PROGRESS, delivery: deliveryId },
      { $set: { status: ORDER_STATUS.COMPLETED, completedAt: new Date() } },
      { returnDocument: 'after', session }
    );
    if (!updated) throw AppError.badRequest('El pedido ya no está en proceso');
    await User.updateOne({ _id: deliveryId }, { $set: { isAvailable: true } }, { session });
  });
  return getDeliveryOrder(deliveryId, orderId);
}
