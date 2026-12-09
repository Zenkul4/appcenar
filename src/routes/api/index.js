import { Router } from 'express';
import { ROLES } from '../../models/index.js';
import { jwtAuth, authorize } from '../../middlewares/apiAuth.js';
import { apiValidate } from '../../middlewares/validate.js';
import { uploadSingle } from '../../config/upload.js';
import { listQueryRules, mongoIdParam } from '../../validators/common.js';
import * as authRules from '../../validators/authValidators.js';
import * as rules from '../../validators/resourceValidators.js';
import * as authCtrl from '../../controllers/api/authController.js';
import {
  account,
  catalog,
  orders,
  addresses,
  favorites,
  categories,
  products,
  admin,
  configurations,
  commerceTypes,
} from '../../controllers/api/resourceControllers.js';

const router = Router();
const { ADMIN, CLIENT, DELIVERY, COMMERCE } = ROLES;
const list = (...extra) => apiValidate([...listQueryRules, ...extra]);
const byId = apiValidate([mongoIdParam('id')]);

// ===================== Auth (público) =====================
router.post('/auth/login', apiValidate(authRules.loginRules), authCtrl.login);
router.post(
  '/auth/register-client',
  uploadSingle('profiles', 'profileImage'),
  apiValidate(authRules.registerUserRules),
  authCtrl.registerClient
);
router.post(
  '/auth/register-delivery',
  uploadSingle('profiles', 'profileImage'),
  apiValidate(authRules.registerUserRules),
  authCtrl.registerDelivery
);
router.post(
  '/auth/register-commerce',
  uploadSingle('logos', 'logo'),
  apiValidate(authRules.registerCommerceRules),
  authCtrl.registerCommerce
);
router.post('/auth/confirm-email', apiValidate(authRules.confirmEmailRules), authCtrl.confirmEmail);
router.post('/auth/forgot-password', apiValidate(authRules.forgotPasswordRules), authCtrl.forgotPassword);
router.post('/auth/reset-password', apiValidate(authRules.resetPasswordApiRules), authCtrl.resetPassword);

// ===================== Todo lo demás requiere JWT =====================
router.use(jwtAuth);

// ---------- Account (cualquier rol) ----------
const uploadProfileByRole = (req, res, next) =>
  req.auth.role === COMMERCE
    ? uploadSingle('logos', 'logo')(req, res, next)
    : uploadSingle('profiles', 'profileImage')(req, res, next);

router.get('/account/me', account.me);
router.patch(
  '/account/me',
  uploadProfileByRole,
  apiValidate([rules.profileRulesFor((req) => req.auth.role)]),
  account.updateMe
);

// ---------- Commerce catalog (Client) ----------
router.get('/commerce-types', authorize(CLIENT), list(), catalog.commerceTypes);
router.get('/commerce', authorize(CLIENT), list(...rules.commerceListQuery), catalog.commerces);
router.get('/commerce/:commerceId/catalog', authorize(CLIENT), apiValidate([mongoIdParam('commerceId')]), catalog.catalog);

// ---------- Orders ----------
router.post('/orders', authorize(CLIENT), apiValidate(rules.createOrderRules), orders.create);
router.get('/orders/my-orders', authorize(CLIENT), list(...rules.orderStatusQuery), orders.myOrders);
router.get('/orders/my-orders/:id', authorize(CLIENT), byId, orders.myOrder);
router.get('/orders/commerce', authorize(COMMERCE), list(...rules.orderStatusQuery), orders.commerceOrders);
router.get('/orders/commerce/:id', authorize(COMMERCE), byId, orders.commerceOrder);
router.patch('/orders/:id/assign-delivery', authorize(COMMERCE), byId, orders.assignDelivery);
router.get('/orders/delivery', authorize(DELIVERY), list(...rules.orderStatusQuery), orders.deliveryOrders);
router.get('/orders/delivery/:id', authorize(DELIVERY), byId, orders.deliveryOrder);
router.patch('/orders/:id/complete', authorize(DELIVERY), byId, orders.complete);

// ---------- Addresses (Client) ----------
router.get('/addresses', authorize(CLIENT), list(), addresses.list);
router.get('/addresses/:id', authorize(CLIENT), byId, addresses.get);
router.post('/addresses', authorize(CLIENT), apiValidate(rules.addressRules), addresses.create);
router.put('/addresses/:id', authorize(CLIENT), apiValidate([mongoIdParam('id'), ...rules.addressRules]), addresses.update);
router.delete('/addresses/:id', authorize(CLIENT), byId, addresses.remove);

// ---------- Favorites (Client) ----------
router.get('/favorites', authorize(CLIENT), list(), favorites.list);
router.post('/favorites', authorize(CLIENT), apiValidate(rules.favoriteRules), favorites.add);
router.delete('/favorites/:commerceId', authorize(CLIENT), apiValidate([mongoIdParam('commerceId')]), favorites.remove);

// ---------- Categories (Commerce) ----------
router.get('/categories', authorize(COMMERCE), list(), categories.list);
router.get('/categories/:id', authorize(COMMERCE), byId, categories.get);
router.post('/categories', authorize(COMMERCE), apiValidate(rules.categoryRules), categories.create);
router.put('/categories/:id', authorize(COMMERCE), apiValidate([mongoIdParam('id'), ...rules.categoryRules]), categories.update);
router.delete('/categories/:id', authorize(COMMERCE), byId, categories.remove);

// ---------- Products (Commerce) ----------
router.get('/products', authorize(COMMERCE), list(), products.list);
router.get('/products/:id', authorize(COMMERCE), byId, products.get);
router.post(
  '/products',
  authorize(COMMERCE),
  uploadSingle('products', 'image'),
  apiValidate(rules.createProductRules),
  products.create
);
router.put(
  '/products/:id',
  authorize(COMMERCE),
  uploadSingle('products', 'image'),
  apiValidate([mongoIdParam('id'), ...rules.updateProductRules]),
  products.update
);
router.delete('/products/:id', authorize(COMMERCE), byId, products.remove);

// ---------- Admin dashboard & users ----------
router.get('/admin/dashboard', authorize(ADMIN), admin.dashboard);
router.get('/admin/users/clients', authorize(ADMIN), list(), admin.clients);
router.get('/admin/users/deliveries', authorize(ADMIN), list(), admin.deliveries);
router.get('/admin/users/commerces', authorize(ADMIN), list(), admin.commerces);
router.get('/admin/users/admins', authorize(ADMIN), list(), admin.admins);
router.post('/admin/users/admins', authorize(ADMIN), apiValidate(rules.createAdminApiRules), admin.createAdmin);
router.put(
  '/admin/users/admins/:id',
  authorize(ADMIN),
  apiValidate([mongoIdParam('id'), ...rules.updateAdminApiRules]),
  admin.updateAdmin
);
router.patch(
  '/admin/users/:id/status',
  authorize(ADMIN),
  apiValidate([mongoIdParam('id'), ...rules.userStatusRules]),
  admin.updateStatus
);

// ---------- Configurations (Admin) ----------
router.get('/configurations', authorize(ADMIN), list(), configurations.list);
router.get('/configurations/:key', authorize(ADMIN), configurations.get);
router.put('/configurations/:key', authorize(ADMIN), apiValidate(rules.configurationRules), configurations.update);

// ---------- Commerce types (lectura: Admin y Client; administración: Admin) ----------
router.get('/admin/commerce-types', authorize(ADMIN, CLIENT), list(), commerceTypes.list);
router.get('/admin/commerce-types/:id', authorize(ADMIN, CLIENT), byId, commerceTypes.get);
router.post(
  '/admin/commerce-types',
  authorize(ADMIN),
  uploadSingle('icons', 'icon'),
  apiValidate(rules.createCommerceTypeApiRules),
  commerceTypes.create
);
router.put(
  '/admin/commerce-types/:id',
  authorize(ADMIN),
  uploadSingle('icons', 'icon'),
  apiValidate([mongoIdParam('id'), ...rules.updateCommerceTypeApiRules]),
  commerceTypes.update
);
router.delete('/admin/commerce-types/:id', authorize(ADMIN), byId, commerceTypes.remove);

export default router;
