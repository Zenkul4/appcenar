import * as dashboardService from '../../services/dashboardService.js';
import * as adminUserService from '../../services/adminUserService.js';
import * as configurationService from '../../services/configurationService.js';
import * as commerceTypeService from '../../services/commerceTypeService.js';
import { CONFIG_KEYS } from '../../models/index.js';
import { formAction, flashAction, safeReturn } from '../../utils/webForm.js';

const uid = (req) => req.currentUser.id;

// ---------- Dashboard ----------
export async function dashboard(_req, res) {
  const metrics = await dashboardService.getDashboardMetrics();
  res.render('admin/dashboard', { title: 'Dashboard', metrics });
}

// ---------- Listados de usuarios ----------
export async function clients(req, res) {
  const page = await adminUserService.listClients(req.query);
  res.render('admin/clients', { title: 'Clientes', page, returnTo: req.originalUrl });
}

export async function deliveries(req, res) {
  const page = await adminUserService.listDeliveries(req.query);
  res.render('admin/deliveries', { title: 'Deliveries', page, returnTo: req.originalUrl });
}

export async function commerces(req, res) {
  const page = await adminUserService.listCommerces(req.query);
  res.render('admin/commerces', { title: 'Comercios', page, returnTo: req.originalUrl });
}

/** Activar / inactivar cualquier usuario (las reglas del admin por defecto y del propio usuario están en el servicio). */
export const updateStatus = flashAction(
  async (req, res) => {
    const isActive = req.body.isActive === 'true';
    await adminUserService.updateUserStatus(req.params.id, isActive, uid(req));
    req.flash('success', isActive ? 'Usuario activado correctamente.' : 'Usuario inactivado correctamente.');
    res.redirect(safeReturn(req.body.returnTo, '/admin'));
  },
  (req) => safeReturn(req.body.returnTo, '/admin')
);

// ---------- Configuración ----------
export async function configuration(req, res) {
  const itbis = await configurationService.getConfiguration(CONFIG_KEYS.ITBIS);
  const all = await configurationService.listConfigurations({ pageSize: 100 });
  res.render('admin/configuration', { title: 'Configuración', itbis, configurations: all.items });
}

export const configurationLocals = async () => ({
  title: 'Editar configuración',
  itbis: await configurationService.getConfiguration(CONFIG_KEYS.ITBIS),
});

export const showConfigurationForm = async (_req, res) => res.render('admin/configuration-form', await configurationLocals());

export const updateConfiguration = formAction('admin/configuration-form', configurationLocals, async (req, res) => {
  await configurationService.updateConfiguration(CONFIG_KEYS.ITBIS, { value: req.body.value });
  req.flash('success', 'Configuración actualizada correctamente.');
  res.redirect('/admin/configuration');
});

// ---------- Administradores ----------
export async function admins(req, res) {
  const page = await adminUserService.listAdmins(req.query, uid(req));
  res.render('admin/admins', { title: 'Administradores', page, returnTo: req.originalUrl });
}

export const adminFormLocals = async (req) => ({
  title: req.params.id ? 'Editar administrador' : 'Nuevo administrador',
  admin: req.params.id ? await adminUserService.getAdmin(req.params.id) : null,
});

/** El admin por defecto y el propio usuario no se pueden editar: ni siquiera se muestra el formulario. */
export async function showAdminForm(req, res) {
  const locals = await adminFormLocals(req);
  if (locals.admin && (locals.admin.isDefaultAdmin || locals.admin.id === uid(req))) {
    req.flash('error', locals.admin.isDefaultAdmin ? 'El administrador por defecto no puede ser modificado.' : 'No puede editar su propio usuario.');
    return res.redirect('/admin/admins');
  }
  return res.render('admin/admin-form', locals);
}

export const createAdmin = formAction('admin/admin-form', adminFormLocals, async (req, res) => {
  await adminUserService.createAdmin(req.body);
  req.flash('success', 'Administrador creado correctamente.');
  res.redirect('/admin/admins');
});

export const updateAdmin = formAction('admin/admin-form', adminFormLocals, async (req, res) => {
  await adminUserService.updateAdmin(req.params.id, req.body, uid(req));
  req.flash('success', 'Administrador actualizado correctamente.');
  res.redirect('/admin/admins');
});

// ---------- Tipos de comercio ----------
export async function commerceTypes(req, res) {
  const page = await commerceTypeService.listCommerceTypes(req.query);
  res.render('admin/commerce-types', { title: 'Tipos de comercio', page });
}

export const commerceTypeFormLocals = async (req) => ({
  title: req.params.id ? 'Editar tipo de comercio' : 'Nuevo tipo de comercio',
  type: req.params.id ? await commerceTypeService.getCommerceType(req.params.id) : null,
});

export const showCommerceTypeForm = async (req, res) =>
  res.render('admin/commerce-type-form', await commerceTypeFormLocals(req));

export const createCommerceType = formAction('admin/commerce-type-form', commerceTypeFormLocals, async (req, res) => {
  await commerceTypeService.createCommerceType({ ...req.body, isActive: true }, req.filePath);
  req.flash('success', 'Tipo de comercio creado correctamente.');
  res.redirect('/admin/commerce-types');
});

export const updateCommerceType = formAction('admin/commerce-type-form', commerceTypeFormLocals, async (req, res) => {
  const current = await commerceTypeService.getCommerceType(req.params.id);
  await commerceTypeService.updateCommerceType(req.params.id, { ...req.body, isActive: current.isActive }, req.filePath);
  req.flash('success', 'Tipo de comercio actualizado correctamente.');
  res.redirect('/admin/commerce-types');
});

export async function confirmDeleteCommerceType(req, res) {
  const type = await commerceTypeService.getCommerceType(req.params.id);
  res.render('shared/confirm', {
    title: 'Eliminar tipo de comercio',
    message: '¿Está seguro que desea eliminar este tipo de comercio y todos los comercios asociado a este tipo?',
    detail: `${type.name} — ${type.commerceCount} comercio(s) asociado(s). Se eliminarán también sus productos, categorías, pedidos y favoritos.`,
    action: `/admin/commerce-types/${type.id}/delete`,
    cancelUrl: '/admin/commerce-types',
    danger: true,
  });
}

export async function deleteCommerceType(req, res) {
  await commerceTypeService.deleteCommerceType(req.params.id);
  req.flash('success', 'Tipo de comercio eliminado junto con sus comercios asociados.');
  res.redirect('/admin/commerce-types');
}
