import * as orderService from '../../services/orderService.js';
import * as categoryService from '../../services/categoryService.js';
import * as productService from '../../services/productService.js';
import { formAction, flashAction } from '../../utils/webForm.js';

const cid = (req) => req.currentUser.commerceId;

// ---------- Home: pedidos (más reciente primero, filtrables por estado) ----------
export async function home(req, res) {
  const page = await orderService.listCommerceOrders(cid(req), req.query);
  res.render('shared/orders', { title: 'Pedidos recibidos', page, baseUrl: '/commerce/orders', showStatusFilter: true });
}

export async function orderDetail(req, res) {
  const order = await orderService.getCommerceOrder(cid(req), req.params.id);
  res.render('shared/order-detail', {
    title: 'Detalle del pedido',
    order,
    backUrl: '/commerce',
    showAddress: true,
    assignUrl: order.canAssignDelivery ? `/commerce/orders/${order.id}/assign-delivery` : null,
  });
}

export const assignDelivery = flashAction(
  async (req, res) => {
    await orderService.assignDelivery(req.params.id, cid(req));
    req.flash('success', 'Delivery asignado. El pedido ahora está en proceso.');
    res.redirect(`/commerce/orders/${req.params.id}`);
  },
  (req) => `/commerce/orders/${req.params.id}`
);

// ---------- Categorías ----------
export async function categories(req, res) {
  const page = await categoryService.listCategories(cid(req), req.query);
  res.render('commerce/categories', { title: 'Categorías', page });
}

export const categoryFormLocals = async (req) => ({
  title: req.params.id ? 'Editar categoría' : 'Nueva categoría',
  category: req.params.id ? await categoryService.getCategory(cid(req), req.params.id) : null,
});

export const showCategoryForm = async (req, res) => res.render('commerce/category-form', await categoryFormLocals(req));

export const createCategory = formAction('commerce/category-form', categoryFormLocals, async (req, res) => {
  await categoryService.createCategory(cid(req), req.body);
  req.flash('success', 'Categoría creada correctamente.');
  res.redirect('/commerce/categories');
});

export const updateCategory = formAction('commerce/category-form', categoryFormLocals, async (req, res) => {
  await categoryService.updateCategory(cid(req), req.params.id, req.body);
  req.flash('success', 'Categoría actualizada correctamente.');
  res.redirect('/commerce/categories');
});

export async function confirmDeleteCategory(req, res) {
  const category = await categoryService.getCategory(cid(req), req.params.id);
  res.render('shared/confirm', {
    title: 'Eliminar categoría',
    message: '¿Está seguro que desea eliminar esta categoría?',
    detail: `${category.name}${category.productCount ? ` (también se eliminarán sus ${category.productCount} producto(s))` : ''}`,
    action: `/commerce/categories/${category.id}/delete`,
    cancelUrl: '/commerce/categories',
  });
}

export async function deleteCategory(req, res) {
  await categoryService.deleteCategory(cid(req), req.params.id);
  req.flash('success', 'Categoría eliminada correctamente.');
  res.redirect('/commerce/categories');
}

// ---------- Productos ----------
export async function products(req, res) {
  const page = await productService.listProducts(cid(req), req.query);
  res.render('commerce/products', { title: 'Productos', page });
}

export const productFormLocals = async (req) => ({
  title: req.params.id ? 'Editar producto' : 'Nuevo producto',
  product: req.params.id ? await productService.getProduct(cid(req), req.params.id) : null,
  categories: await categoryService.listAllCategories(cid(req)),
});

export const showProductForm = async (req, res) => res.render('commerce/product-form', await productFormLocals(req));

export const createProduct = formAction('commerce/product-form', productFormLocals, async (req, res) => {
  await productService.createProduct(cid(req), req.body, req.filePath);
  req.flash('success', 'Producto creado correctamente.');
  res.redirect('/commerce/products');
});

export const updateProduct = formAction('commerce/product-form', productFormLocals, async (req, res) => {
  await productService.updateProduct(cid(req), req.params.id, req.body, req.filePath);
  req.flash('success', 'Producto actualizado correctamente.');
  res.redirect('/commerce/products');
});

export async function confirmDeleteProduct(req, res) {
  const product = await productService.getProduct(cid(req), req.params.id);
  res.render('shared/confirm', {
    title: 'Eliminar producto',
    message: '¿Está seguro que desea eliminar este producto?',
    detail: product.name,
    action: `/commerce/products/${product.id}/delete`,
    cancelUrl: '/commerce/products',
  });
}

export async function deleteProduct(req, res) {
  await productService.deleteProduct(cid(req), req.params.id);
  req.flash('success', 'Producto eliminado correctamente.');
  res.redirect('/commerce/products');
}
