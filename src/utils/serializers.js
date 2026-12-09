// Convierte documentos de Mongo en objetos planos con "id" (los usan la API y las vistas).
import { ORDER_STATUS } from '../models/Order.js';

export const toId = (v) => (v ? String(v._id ?? v) : null);
const isPopulated = (v) => v && typeof v === 'object' && v._id && Object.keys(v).length > 1;

export function userDto(u, roleName) {
  if (!u) return null;
  return {
    id: toId(u),
    firstName: u.firstName,
    lastName: u.lastName,
    userName: u.userName,
    email: u.email,
    phone: u.phone,
    idCard: u.idCard,
    profileImage: u.profileImage,
    role: roleName ?? u.roleName ?? null,
    isActive: u.isActive,
    isDefaultAdmin: Boolean(u.isDefaultAdmin),
    createdAt: u.createdAt,
  };
}

export const commerceTypeDto = (t, extra = {}) =>
  t && {
    id: toId(t),
    name: t.name,
    description: t.description,
    icon: t.icon,
    isActive: t.isActive,
    createdAt: t.createdAt,
    ...extra,
  };

export function commerceDto(c, user, extra = {}) {
  if (!c) return null;
  const u = user ?? (isPopulated(c.user) ? c.user : null);
  return {
    id: toId(c),
    userId: toId(c.user),
    name: c.name,
    description: c.description,
    logo: c.logo,
    openingTime: c.openingTime,
    closingTime: c.closingTime,
    commerceTypeId: toId(c.commerceType),
    commerceType: isPopulated(c.commerceType) ? { id: toId(c.commerceType), name: c.commerceType.name } : undefined,
    phone: u?.phone,
    email: u?.email,
    userName: u?.userName,
    isActive: u?.isActive,
    ...extra,
  };
}

export const categoryDto = (c, extra = {}) =>
  c && {
    id: toId(c),
    commerceId: toId(c.commerce),
    name: c.name,
    description: c.description,
    productCount: c.productCount,
    createdAt: c.createdAt,
    ...extra,
  };

export const productDto = (p) =>
  p && {
    id: toId(p),
    commerceId: toId(p.commerce),
    categoryId: toId(p.category),
    category: isPopulated(p.category) ? { id: toId(p.category), name: p.category.name } : undefined,
    name: p.name,
    description: p.description,
    price: p.price,
    image: p.image,
    isActive: p.isActive,
    createdAt: p.createdAt,
  };

export const addressDto = (a) =>
  a && {
    id: toId(a),
    label: a.label,
    street: a.street,
    sector: a.sector,
    city: a.city,
    reference: a.reference,
    createdAt: a.createdAt,
  };

const commerceMini = (c) =>
  isPopulated(c) ? { id: toId(c), name: c.name, logo: c.logo } : { id: toId(c), name: null, logo: null };

export function orderSummaryDto(o) {
  return {
    id: toId(o),
    status: o.status,
    commerce: commerceMini(o.commerce),
    total: o.total,
    productCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
    createdAt: o.createdAt,
  };
}

export function orderDetailDto(o, { includeAddress = true, extra = {} } = {}) {
  return {
    id: toId(o),
    status: o.status,
    commerceId: toId(o.commerce),
    commerce: commerceMini(o.commerce),
    clientId: toId(o.client),
    client: isPopulated(o.client)
      ? { id: toId(o.client), firstName: o.client.firstName, lastName: o.client.lastName, phone: o.client.phone }
      : undefined,
    deliveryId: toId(o.delivery),
    delivery: isPopulated(o.delivery)
      ? { id: toId(o.delivery), firstName: o.delivery.firstName, lastName: o.delivery.lastName, phone: o.delivery.phone }
      : undefined,
    addressId: includeAddress ? toId(o.address) : undefined,
    address: includeAddress ? o.addressSnapshot : undefined,
    items: o.items.map((i) => ({
      productId: toId(i.product),
      name: i.name,
      image: i.image,
      price: i.price,
      quantity: i.quantity,
      lineTotal: i.lineTotal,
    })),
    productCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
    subtotal: o.subtotal,
    itbisPercentage: o.itbisPercentage,
    itbisAmount: o.itbisAmount,
    total: o.total,
    createdAt: o.createdAt,
    assignedAt: o.assignedAt,
    completedAt: o.completedAt,
    isPending: o.status === ORDER_STATUS.PENDING,
    isInProgress: o.status === ORDER_STATUS.IN_PROGRESS,
    isCompleted: o.status === ORDER_STATUS.COMPLETED,
    ...extra,
  };
}

export const configurationDto = (c) =>
  c && {
    id: toId(c),
    key: c.key,
    value: c.value,
    type: c.type,
    min: c.min,
    max: c.max,
    description: c.description,
    updatedAt: c.updatedAt,
  };
