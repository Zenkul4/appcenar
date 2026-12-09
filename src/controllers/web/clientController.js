import * as catalogService from '../../services/catalogService.js';
import * as favoriteService from '../../services/favoriteService.js';
import * as orderService from '../../services/orderService.js';
import * as addressService from '../../services/addressService.js';
import * as cartService from '../../services/cartService.js';
import { getCurrentItbis } from '../../services/configurationService.js';
import { formAction, flashAction, safeReturn } from '../../utils/webForm.js';

const uid = (req) => req.currentUser.id;

// ---------- Home: tipos de comercio ----------
export async function home(req, res) {
  const types = await catalogService.listActiveCommerceTypes({ pageSize: 100 });
  res.render('client/home', { title: 'Inicio', types: types.items });
}

// ---------- Listado de comercios por tipo ----------
export async function commerces(req, res) {
  // Sin tipo elegido no hay listado que mostrar: vuelve al home con los tipos
  if (!req.query.type) return res.redirect('/client');
  const type = await catalogService.getActiveCommerceType(req.query.type);
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const [page, totalOfType] = await Promise.all([
    catalogService.listActiveCommerces(
      { commerceTypeId: type.id, search, page: req.query.page, pageSize: 12 },
      uid(req)
    ),
    catalogService.listActiveCommerces({ commerceTypeId: type.id, pageSize: 1 }),
  ]);
  res.render('client/commerces', {
    title: type.name,
    type,
    search,
    page,
    totalOfType: totalOfType.totalItems,
    returnTo: req.originalUrl,
  });
}

export const toggleFavorite = flashAction(
  async (req, res) => {
    const isFavorite = await favoriteService.toggleFavorite(uid(req), req.params.commerceId);
    req.flash('success', isFavorite ? 'Comercio agregado a favoritos.' : 'Comercio removido de favoritos.');
    res.redirect(safeReturn(req.body.returnTo, '/client'));
  },
  (req) => safeReturn(req.body.returnTo, '/client')
);

// ---------- Catálogo + carrito ----------
export async function catalog(req, res) {
  const data = await catalogService.getCatalog(req.params.id, uid(req));
  const cart = await cartService.getCartDetails(req.session.cart, data.commerce.id);
  const inCart = new Set(cart.productIds);
  data.categories.forEach((group) => group.products.forEach((p) => (p.inCart = inCart.has(p.id))));
  res.render('client/catalog', { title: data.commerce.name, ...data, cart });
}

export const addToCart = flashAction(
  async (req, res) => {
    const before = req.session.cart;
    req.session.cart = await cartService.addToCart(before, req.params.id, req.body.productId);
    if (before && before.commerceId && before.commerceId !== req.session.cart.commerceId && before.productIds.length) {
      req.flash('success', 'Se inició un nuevo pedido con este comercio (el anterior se descartó).');
    }
    res.redirect(`/client/commerces/${req.params.id}/catalog`);
  },
  (req) => `/client/commerces/${req.params.id}/catalog`
);

export function removeFromCart(req, res) {
  req.session.cart = cartService.removeFromCart(req.session.cart, req.body.productId);
  res.redirect(`/client/commerces/${req.params.id}/catalog`);
}

// ---------- Checkout: seleccionar dirección, ITBIS y total ----------
async function checkoutLocals(req) {
  const cart = await cartService.getCartDetails(req.session.cart);
  if (!cart.items.length) return null;
  const [commerce, addresses, itbis] = await Promise.all([
    catalogService.getActiveCommerce(cart.commerceId),
    addressService.listAllAddresses(uid(req)),
    getCurrentItbis(),
  ]);
  const totals = orderService.calculateTotals(cart.items.map((p) => ({ price: p.price, quantity: 1 })), itbis);
  return {
    title: 'Confirmar pedido',
    cart,
    commerce: { id: String(commerce._id), name: commerce.name, logo: commerce.logo },
    addresses,
    totals,
    selectedAddressId: req.body?.addressId,
  };
}

export async function checkout(req, res) {
  const locals = await checkoutLocals(req);
  if (!locals) {
    req.flash('error', 'Su pedido está vacío. Agregue productos desde el catálogo.');
    return res.redirect('/client');
  }
  return res.render('client/checkout', locals);
}

export async function placeOrder(req, res) {
  const cart = await cartService.getCartDetails(req.session.cart);
  if (!cart.items.length) {
    req.flash('error', 'Su pedido está vacío.');
    return res.redirect('/client');
  }
  try {
    await orderService.createOrder(uid(req), {
      addressId: req.body.addressId,
      items: cart.productIds.map((productId) => ({ productId, quantity: 1 })),
    });
  } catch (err) {
    if (!err.status || err.status >= 500) throw err;
    req.flash('error', err.message);
    return res.redirect('/client/checkout');
  }
  req.session.cart = null;
  req.flash('success', 'Pedido realizado correctamente. Está pendiente de ser asignado a un delivery.');
  return res.redirect('/client');
}

// ---------- Mis pedidos ----------
export async function orders(req, res) {
  const page = await orderService.listClientOrders(uid(req), req.query);
  res.render('shared/orders', {
    title: 'Mis pedidos',
    page,
    baseUrl: '/client/orders',
    showStatusFilter: true,
  });
}

export async function orderDetail(req, res) {
  const order = await orderService.getClientOrder(uid(req), req.params.id);
  res.render('shared/order-detail', { title: 'Detalle del pedido', order, backUrl: '/client/orders', showAddress: true });
}

// ---------- Mis direcciones ----------
export async function addresses(req, res) {
  const page = await addressService.listAddresses(uid(req), req.query);
  res.render('client/addresses', { title: 'Mis direcciones', page });
}

export const addressFormLocals = async (req) => ({
  title: req.params.id ? 'Editar dirección' : 'Nueva dirección',
  address: req.params.id ? await addressService.getAddress(uid(req), req.params.id) : null,
});

export const showAddressForm = async (req, res) => res.render('client/address-form', await addressFormLocals(req));

export const createAddress = formAction('client/address-form', addressFormLocals, async (req, res) => {
  await addressService.createAddress(uid(req), req.body);
  req.flash('success', 'Dirección creada correctamente.');
  res.redirect('/client/addresses');
});

export const updateAddress = formAction('client/address-form', addressFormLocals, async (req, res) => {
  await addressService.updateAddress(uid(req), req.params.id, req.body);
  req.flash('success', 'Dirección actualizada correctamente.');
  res.redirect('/client/addresses');
});

export async function confirmDeleteAddress(req, res) {
  const address = await addressService.getAddress(uid(req), req.params.id);
  res.render('shared/confirm', {
    title: 'Eliminar dirección',
    message: '¿Está seguro que desea eliminar esta dirección?',
    detail: address.label,
    action: `/client/addresses/${address.id}/delete`,
    cancelUrl: '/client/addresses',
  });
}

export async function deleteAddress(req, res) {
  await addressService.deleteAddress(uid(req), req.params.id);
  req.flash('success', 'Dirección eliminada correctamente.');
  res.redirect('/client/addresses');
}

// ---------- Mis favoritos ----------
export async function favorites(req, res) {
  const page = await favoriteService.listFavorites(uid(req), req.query);
  res.render('client/favorites', { title: 'Mis favoritos', page });
}

export const removeFavorite = flashAction(async (req, res) => {
  await favoriteService.removeFavorite(uid(req), req.params.commerceId);
  req.flash('success', 'Comercio removido de favoritos.');
  res.redirect('/client/favorites');
}, '/client/favorites');
