import { Router } from 'express';
import { ROLES } from '../../models/index.js';
import { requireAuth, requireRole, redirectIfAuthenticated } from '../../middlewares/webAuth.js';
import { webValidate } from '../../middlewares/validate.js';
import { uploadSingle } from '../../config/upload.js';
import {
  loginRules,
  registerWebRules,
  registerCommerceRules,
  forgotPasswordRules,
  resetPasswordRules,
} from '../../validators/authValidators.js';
import {
  profileRulesFor,
  addressRules,
  categoryRules,
  createProductRules,
  updateProductRules,
  createAdminWebRules,
  updateAdminWebRules,
  createCommerceTypeWebRules,
  updateCommerceTypeWebRules,
} from '../../validators/resourceValidators.js';
import { body } from 'express-validator';
import * as auth from '../../controllers/web/authController.js';
import * as profile from '../../controllers/web/profileController.js';
import * as client from '../../controllers/web/clientController.js';
import * as commerce from '../../controllers/web/commerceController.js';
import * as delivery from '../../controllers/web/deliveryController.js';
import * as admin from '../../controllers/web/adminController.js';

const router = Router();

// ===================== Auth (público) =====================
router.get('/', redirectIfAuthenticated, (_req, res) => res.redirect('/login'));
router.get('/login', redirectIfAuthenticated, auth.showLogin);
router.post('/login', redirectIfAuthenticated, webValidate(loginRules, 'auth/login'), auth.login);
router.get('/register', redirectIfAuthenticated, auth.showRegister);
router.post(
  '/register',
  redirectIfAuthenticated,
  uploadSingle('profiles', 'profileImage'),
  webValidate(registerWebRules, 'auth/register', auth.registerLocals),
  auth.register
);
router.get('/register-commerce', redirectIfAuthenticated, auth.showRegisterCommerce);
router.post(
  '/register-commerce',
  redirectIfAuthenticated,
  uploadSingle('logos', 'logo'),
  webValidate(registerCommerceRules, 'auth/register-commerce', auth.commerceTypeLocals),
  auth.registerCommerce
);
router.get('/forgot-password', redirectIfAuthenticated, auth.showForgot);
router.post('/forgot-password', redirectIfAuthenticated, webValidate(forgotPasswordRules, 'auth/forgot-password'), auth.forgot);
router.get('/reset-password/:token', auth.showReset);
router.post('/reset-password/:token', webValidate(resetPasswordRules, 'auth/reset-password', auth.resetLocals), auth.reset);
router.get('/activate/:token', auth.activate);
router.post('/logout', auth.logout);

// "Mi perfil" compartido (Cliente, Delivery, Comercio): la foto/logo va a su carpeta según el rol
const uploadProfile = (req, res, next) =>
  req.currentUser.role === ROLES.COMMERCE
    ? uploadSingle('logos', 'logo')(req, res, next)
    : uploadSingle('profiles', 'profileImage')(req, res, next);
const profileRoutes = (r) => {
  r.get('/profile', profile.show);
  r.post(
    '/profile',
    uploadProfile,
    webValidate([profileRulesFor((req) => req.currentUser.role)], 'shared/profile', profile.profileLocals),
    profile.update
  );
};

// ===================== Cliente =====================
const c = Router();
c.use(requireAuth, requireRole(ROLES.CLIENT));
c.get('/', client.home);
c.get('/commerces', client.commerces);
c.get('/commerces/:id/catalog', client.catalog);
c.post('/commerces/:id/cart/add', client.addToCart);
c.post('/commerces/:id/cart/remove', client.removeFromCart);
c.get('/checkout', client.checkout);
c.post('/checkout', client.placeOrder);
profileRoutes(c);
c.get('/orders', client.orders);
c.get('/orders/:id', client.orderDetail);
c.get('/addresses', client.addresses);
c.get('/addresses/create', client.showAddressForm);
c.post('/addresses/create', webValidate(addressRules, 'client/address-form', client.addressFormLocals), client.createAddress);
c.get('/addresses/:id/edit', client.showAddressForm);
c.post('/addresses/:id/edit', webValidate(addressRules, 'client/address-form', client.addressFormLocals), client.updateAddress);
c.get('/addresses/:id/delete', client.confirmDeleteAddress);
c.post('/addresses/:id/delete', client.deleteAddress);
c.get('/favorites', client.favorites);
c.post('/favorites/:commerceId/toggle', client.toggleFavorite);
c.post('/favorites/:commerceId/remove', client.removeFavorite);
router.use('/client', c);

// ===================== Comercio =====================
const m = Router();
m.use(requireAuth, requireRole(ROLES.COMMERCE));
m.get('/', commerce.home);
m.get('/orders', commerce.home);
m.get('/orders/:id', commerce.orderDetail);
m.post('/orders/:id/assign-delivery', commerce.assignDelivery);
profileRoutes(m);
m.get('/categories', commerce.categories);
m.get('/categories/create', commerce.showCategoryForm);
m.post('/categories/create', webValidate(categoryRules, 'commerce/category-form', commerce.categoryFormLocals), commerce.createCategory);
m.get('/categories/:id/edit', commerce.showCategoryForm);
m.post('/categories/:id/edit', webValidate(categoryRules, 'commerce/category-form', commerce.categoryFormLocals), commerce.updateCategory);
m.get('/categories/:id/delete', commerce.confirmDeleteCategory);
m.post('/categories/:id/delete', commerce.deleteCategory);
m.get('/products', commerce.products);
m.get('/products/create', commerce.showProductForm);
m.post(
  '/products/create',
  uploadSingle('products', 'image'),
  webValidate(createProductRules, 'commerce/product-form', commerce.productFormLocals),
  commerce.createProduct
);
m.get('/products/:id/edit', commerce.showProductForm);
m.post(
  '/products/:id/edit',
  uploadSingle('products', 'image'),
  webValidate(updateProductRules, 'commerce/product-form', commerce.productFormLocals),
  commerce.updateProduct
);
m.get('/products/:id/delete', commerce.confirmDeleteProduct);
m.post('/products/:id/delete', commerce.deleteProduct);
router.use('/commerce', m);

// ===================== Delivery =====================
const d = Router();
d.use(requireAuth, requireRole(ROLES.DELIVERY));
d.get('/', delivery.home);
d.get('/orders', delivery.home);
d.get('/orders/:id', delivery.orderDetail);
d.post('/orders/:id/complete', delivery.complete);
profileRoutes(d);
router.use('/delivery', d);

// ===================== Administrador =====================
const a = Router();
a.use(requireAuth, requireRole(ROLES.ADMIN));
a.get('/', admin.dashboard);
a.get('/clients', admin.clients);
a.get('/deliveries', admin.deliveries);
a.get('/commerces', admin.commerces);
a.post('/users/:id/status', admin.updateStatus);
a.get('/configuration', admin.configuration);
a.get('/configuration/edit', admin.showConfigurationForm);
a.post(
  '/configuration/edit',
  webValidate(
    [body('value').trim().notEmpty().withMessage('El ITBIS es requerido').bail().isFloat({ min: 0, max: 100 }).withMessage('El ITBIS debe ser un número entre 0 y 100')],
    'admin/configuration-form',
    admin.configurationLocals
  ),
  admin.updateConfiguration
);
a.get('/admins', admin.admins);
a.get('/admins/create', admin.showAdminForm);
a.post('/admins/create', webValidate(createAdminWebRules, 'admin/admin-form', admin.adminFormLocals), admin.createAdmin);
a.get('/admins/:id/edit', admin.showAdminForm);
a.post('/admins/:id/edit', webValidate(updateAdminWebRules, 'admin/admin-form', admin.adminFormLocals), admin.updateAdmin);
a.get('/commerce-types', admin.commerceTypes);
a.get('/commerce-types/create', admin.showCommerceTypeForm);
a.post(
  '/commerce-types/create',
  uploadSingle('icons', 'icon'),
  webValidate(createCommerceTypeWebRules, 'admin/commerce-type-form', admin.commerceTypeFormLocals),
  admin.createCommerceType
);
a.get('/commerce-types/:id/edit', admin.showCommerceTypeForm);
a.post(
  '/commerce-types/:id/edit',
  uploadSingle('icons', 'icon'),
  webValidate(updateCommerceTypeWebRules, 'admin/commerce-type-form', admin.commerceTypeFormLocals),
  admin.updateCommerceType
);
a.get('/commerce-types/:id/delete', admin.confirmDeleteCommerceType);
a.post('/commerce-types/:id/delete', admin.deleteCommerceType);
router.use('/admin', a);

export default router;
