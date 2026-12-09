import { Order, User, Commerce, Product, ROLES } from '../models/index.js';
import { getRoleId } from '../utils/roles.js';
import { startOfToday } from '../utils/dates.js';

async function countUsersByStatus(roleName) {
  const role = await getRoleId(roleName);
  const [active, inactive] = await Promise.all([
    User.countDocuments({ role, isActive: true }),
    User.countDocuments({ role, isActive: false }),
  ]);
  return { active, inactive };
}

/** Indicadores del home del administrador. */
export async function getDashboardMetrics() {
  const [totalOrders, todayOrders, clients, deliveries, commerceStatus, totalProducts] = await Promise.all([
    Order.countDocuments(),
    Order.countDocuments({ createdAt: { $gte: startOfToday() } }),
    countUsersByStatus(ROLES.CLIENT),
    countUsersByStatus(ROLES.DELIVERY),
    Commerce.aggregate([
      { $lookup: { from: 'users', localField: 'user', foreignField: '_id', as: 'u' } },
      { $unwind: '$u' },
      { $group: { _id: '$u.isActive', count: { $sum: 1 } } },
    ]),
    Product.countDocuments(),
  ]);
  const commerces = { active: 0, inactive: 0 };
  commerceStatus.forEach((g) => (g._id ? (commerces.active = g.count) : (commerces.inactive = g.count)));

  return {
    orders: { total: totalOrders, today: todayOrders },
    commerces,
    clients,
    deliveries,
    products: { total: totalProducts },
  };
}
