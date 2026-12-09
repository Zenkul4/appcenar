// Controladores delgados de la API: validan entrada (en las rutas), llaman al servicio y responden JSON.
import * as accountService from '../../services/accountService.js';
import * as catalogService from '../../services/catalogService.js';
import * as orderService from '../../services/orderService.js';
import * as addressService from '../../services/addressService.js';
import * as favoriteService from '../../services/favoriteService.js';
import * as categoryService from '../../services/categoryService.js';
import * as productService from '../../services/productService.js';
import * as dashboardService from '../../services/dashboardService.js';
import * as adminUserService from '../../services/adminUserService.js';
import * as configurationService from '../../services/configurationService.js';
import * as commerceTypeService from '../../services/commerceTypeService.js';

// ---------- Account ----------
export const account = {
  me: async (req, res) => res.json(await accountService.getProfile(req.auth.userId)),
  updateMe: async (req, res) => res.json(await accountService.updateProfile(req.auth.userId, req.body, req.filePath)),
};

// ---------- Commerce catalog (Client) ----------
export const catalog = {
  commerceTypes: async (req, res) => res.json(await catalogService.listActiveCommerceTypes(req.query)),
  commerces: async (req, res) => res.json(await catalogService.listActiveCommerces(req.query, req.auth.userId)),
  catalog: async (req, res) => res.json(await catalogService.getCatalog(req.params.commerceId, req.auth.userId)),
};

// ---------- Orders ----------
export const orders = {
  create: async (req, res) => res.status(201).json(await orderService.createOrder(req.auth.userId, req.body)),
  myOrders: async (req, res) => res.json(await orderService.listClientOrders(req.auth.userId, req.query)),
  myOrder: async (req, res) => res.json(await orderService.getClientOrder(req.auth.userId, req.params.id)),
  commerceOrders: async (req, res) => res.json(await orderService.listCommerceOrders(req.auth.commerceId, req.query)),
  commerceOrder: async (req, res) => res.json(await orderService.getCommerceOrder(req.auth.commerceId, req.params.id)),
  assignDelivery: async (req, res) => res.json(await orderService.assignDelivery(req.params.id, req.auth.commerceId)),
  deliveryOrders: async (req, res) => res.json(await orderService.listDeliveryOrders(req.auth.userId, req.query)),
  deliveryOrder: async (req, res) => res.json(await orderService.getDeliveryOrder(req.auth.userId, req.params.id)),
  complete: async (req, res) => res.json(await orderService.completeOrder(req.params.id, req.auth.userId)),
};

// ---------- Addresses ----------
export const addresses = {
  list: async (req, res) => res.json(await addressService.listAddresses(req.auth.userId, req.query)),
  get: async (req, res) => res.json(await addressService.getAddress(req.auth.userId, req.params.id)),
  create: async (req, res) => res.status(201).json(await addressService.createAddress(req.auth.userId, req.body)),
  update: async (req, res) => res.json(await addressService.updateAddress(req.auth.userId, req.params.id, req.body)),
  remove: async (req, res) => {
    await addressService.deleteAddress(req.auth.userId, req.params.id);
    res.status(204).end();
  },
};

// ---------- Favorites ----------
export const favorites = {
  list: async (req, res) => res.json(await favoriteService.listFavorites(req.auth.userId, req.query)),
  add: async (req, res) => res.status(201).json(await favoriteService.addFavorite(req.auth.userId, req.body.commerceId)),
  remove: async (req, res) => {
    await favoriteService.removeFavorite(req.auth.userId, req.params.commerceId);
    res.status(204).end();
  },
};

// ---------- Categories (Commerce) ----------
export const categories = {
  list: async (req, res) => res.json(await categoryService.listCategories(req.auth.commerceId, req.query)),
  get: async (req, res) => res.json(await categoryService.getCategory(req.auth.commerceId, req.params.id)),
  create: async (req, res) => res.status(201).json(await categoryService.createCategory(req.auth.commerceId, req.body)),
  update: async (req, res) =>
    res.json(await categoryService.updateCategory(req.auth.commerceId, req.params.id, req.body)),
  remove: async (req, res) => {
    await categoryService.deleteCategory(req.auth.commerceId, req.params.id);
    res.status(204).end();
  },
};

// ---------- Products (Commerce) ----------
export const products = {
  list: async (req, res) => res.json(await productService.listProducts(req.auth.commerceId, req.query)),
  get: async (req, res) => res.json(await productService.getProduct(req.auth.commerceId, req.params.id)),
  create: async (req, res) =>
    res.status(201).json(await productService.createProduct(req.auth.commerceId, req.body, req.filePath)),
  update: async (req, res) =>
    res.json(await productService.updateProduct(req.auth.commerceId, req.params.id, req.body, req.filePath)),
  remove: async (req, res) => {
    await productService.deleteProduct(req.auth.commerceId, req.params.id);
    res.status(204).end();
  },
};

// ---------- Admin ----------
export const admin = {
  dashboard: async (_req, res) => res.json(await dashboardService.getDashboardMetrics()),
  clients: async (req, res) => res.json(await adminUserService.listClients(req.query)),
  deliveries: async (req, res) => res.json(await adminUserService.listDeliveries(req.query)),
  commerces: async (req, res) => res.json(await adminUserService.listCommerces(req.query)),
  admins: async (req, res) => res.json(await adminUserService.listAdmins(req.query, req.auth.userId)),
  createAdmin: async (req, res) => res.status(201).json(await adminUserService.createAdmin(req.body)),
  updateAdmin: async (req, res) =>
    res.json(await adminUserService.updateAdmin(req.params.id, req.body, req.auth.userId)),
  updateStatus: async (req, res) =>
    res.json(await adminUserService.updateUserStatus(req.params.id, req.body.isActive, req.auth.userId)),
};

// ---------- Configurations ----------
export const configurations = {
  list: async (req, res) => res.json(await configurationService.listConfigurations(req.query)),
  get: async (req, res) => res.json(await configurationService.getConfiguration(req.params.key)),
  update: async (req, res) => res.json(await configurationService.updateConfiguration(req.params.key, req.body)),
};

// ---------- Commerce types (Admin) ----------
export const commerceTypes = {
  list: async (req, res) => res.json(await commerceTypeService.listCommerceTypes(req.query)),
  get: async (req, res) => res.json(await commerceTypeService.getCommerceType(req.params.id)),
  create: async (req, res) => res.status(201).json(await commerceTypeService.createCommerceType(req.body, req.filePath)),
  update: async (req, res) =>
    res.json(await commerceTypeService.updateCommerceType(req.params.id, req.body, req.filePath)),
  remove: async (req, res) => {
    await commerceTypeService.deleteCommerceType(req.params.id);
    res.status(204).end();
  },
};
