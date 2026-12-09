import * as orderService from '../../services/orderService.js';
import { flashAction } from '../../utils/webForm.js';

const uid = (req) => req.currentUser.id;

export async function home(req, res) {
  const page = await orderService.listDeliveryOrders(uid(req), req.query);
  res.render('shared/orders', { title: 'Pedidos asignados', page, baseUrl: '/delivery/orders', showStatusFilter: true });
}

/** La dirección solo se muestra mientras el pedido está en proceso (el servicio la omite si está completado). */
export async function orderDetail(req, res) {
  const order = await orderService.getDeliveryOrder(uid(req), req.params.id);
  res.render('shared/order-detail', {
    title: 'Detalle del pedido',
    order,
    backUrl: '/delivery',
    showAddress: Boolean(order.address),
    completeUrl: order.canComplete ? `/delivery/orders/${order.id}/complete` : null,
  });
}

export const complete = flashAction(
  async (req, res) => {
    await orderService.completeOrder(req.params.id, uid(req));
    req.flash('success', 'Pedido completado. Ya está disponible para nuevas asignaciones.');
    res.redirect(`/delivery/orders/${req.params.id}`);
  },
  (req) => `/delivery/orders/${req.params.id}`
);
