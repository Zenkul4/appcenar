// Prueba de humo: levanta la app contra un MongoDB en memoria (replica set, con transacciones),
// recorre las reglas de negocio de la API y renderiza las pantallas web de cada rol.
// Uso: npm run test:smoke   (no toca las bases de datos de development ni qa)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// Las imágenes que suba la prueba se borran al final
const UPLOADS = path.resolve('public', 'uploads');
const listUploads = () =>
  fs.existsSync(UPLOADS) ? fs.readdirSync(UPLOADS, { recursive: true }).map((f) => path.join(UPLOADS, f)) : [];
const uploadsBefore = new Set(listUploads());

// Carpeta corta para el binario de MongoDB (en Windows una ruta de más de 260 caracteres impide ejecutarlo)
process.env.MONGOMS_DOWNLOAD_DIR ??= path.join(os.homedir(), '.cache', 'mongodb-binaries');
const { MongoMemoryReplSet } = await import('mongodb-memory-server');
const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
process.env.DB_URI = replSet.getUri('appcenar_smoke');
process.env.MAIL_HOST = ''; // sin SMTP ni Brevo: los correos quedan en el outbox
process.env.BREVO_API_KEY = '';
process.env.APP_URL = 'http://localhost';

const { connectDB, disconnectDB } = await import('../src/config/db.js');
const { runBaseSeeder } = await import('../src/seeders/baseSeeder.js');
const { createApp } = await import('../src/app.js');
const { outbox } = await import('../src/config/mailer.js');
const { env } = await import('../src/config/env.js');
const models = await import('../src/models/index.js');

await connectDB();
await runBaseSeeder();
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;

let passed = 0;
const failures = [];
function check(name, condition, info) {
  if (condition) {
    passed += 1;
  } else {
    failures.push(name);
    console.log(`  FAIL  ${name}${info !== undefined ? ` -> ${JSON.stringify(info).slice(0, 300)}` : ''}`);
  }
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
const png = () => new Blob([PNG], { type: 'image/png' });

async function api(method, path, { token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) {
    body = new FormData();
    for (const [k, v] of Object.entries(form)) {
      if (v instanceof Blob) body.append(k, v, `${k}.png`);
      else if (v !== undefined) body.append(k, String(v));
    }
  }
  const res = await fetch(base + path, { method, headers, body });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

const lastToken = (email, kind) => {
  const mail = [...outbox].reverse().find((m) => m.to === email);
  const match = mail?.html.match(new RegExp(`/${kind}/([a-f0-9]+)`));
  return match?.[1];
};

const person = (n, extra = {}) => ({
  firstName: `Nombre${n}`,
  lastName: `Apellido${n}`,
  userName: `user${n}`,
  email: `user${n}@test.com`,
  password: 'secret123',
  confirmPassword: 'secret123',
  phone: '8091234567',
  profileImage: png(),
  ...extra,
});

async function registerAndActivate(kind, data) {
  const r = await api('POST', `/api/auth/register-${kind}`, { form: data });
  const token = lastToken(data.email, 'activate');
  const c = await api('POST', '/api/auth/confirm-email', { json: { token } });
  const login = await api('POST', '/api/auth/login', { json: { userNameOrEmail: data.userName, password: data.password } });
  return { register: r, confirm: c, token: login.data?.token, raw: token };
}

console.log('== API ==');
// ---------- Seguridad / Auth ----------
check('sin token -> 401', (await api('GET', '/api/account/me')).status === 401);
check('token inválido -> 401', (await api('GET', '/api/account/me', { token: 'abc' })).status === 401);
check('login campos requeridos -> 400', (await api('POST', '/api/auth/login', { json: {} })).status === 400);
check('login credenciales malas -> 401', (await api('POST', '/api/auth/login', { json: { userNameOrEmail: 'admin', password: 'x' } })).status === 401);
const adminLogin = await api('POST', '/api/auth/login', {
  json: { userNameOrEmail: env.defaultAdmin.userName, password: env.defaultAdmin.password },
});
check('login admin -> token, expiresAt, user', adminLogin.status === 200 && adminLogin.data.token && adminLogin.data.expiresAt && adminLogin.data.user.role === 'Admin', adminLogin.data);
const adminToken = adminLogin.data.token;
check('roles por defecto creados', (await models.Role.countDocuments()) === 4);

// ---------- Tipos de comercio ----------
check('tipo sin name -> 400', (await api('POST', '/api/admin/commerce-types', { token: adminToken, form: { icon: png() } })).status === 400);
const typeA = await api('POST', '/api/admin/commerce-types', { token: adminToken, form: { name: 'Restaurante', description: 'Comida', icon: png() } });
check('crear tipo -> 201 con icono', typeA.status === 201 && typeA.data.icon.startsWith('/uploads/icons/'), typeA.data);
const typeB = await api('POST', '/api/admin/commerce-types', { token: adminToken, form: { name: 'Farmacia', icon: png() } });
const typeUpd = await api('PUT', `/api/admin/commerce-types/${typeA.data.id}`, { token: adminToken, form: { name: 'Restaurantes', description: 'Comida' } });
check('editar tipo sin icono -> 200 conserva icono', typeUpd.status === 200 && typeUpd.data.icon === typeA.data.icon, typeUpd.data);
check('obtener tipo por id', (await api('GET', `/api/admin/commerce-types/${typeA.data.id}`, { token: adminToken })).status === 200);

// ---------- Registro ----------
const reg1 = await api('POST', '/api/auth/register-client', { form: person(1) });
check('registro cliente -> 201 inactivo', reg1.status === 201 && reg1.data.user.isActive === false, reg1.data);
check('userName duplicado -> 409', (await api('POST', '/api/auth/register-client', { form: person(1, { email: 'otro@test.com' }) })).status === 409);
check('email duplicado (otro rol) -> 409', (await api('POST', '/api/auth/register-delivery', { form: person(9, { email: 'user1@test.com' }) })).status === 409);
check('password != confirm -> 400', (await api('POST', '/api/auth/register-client', { form: person(8, { confirmPassword: 'nope' }) })).status === 400);
check('registro sin foto -> 400', (await api('POST', '/api/auth/register-client', { form: person(7, { profileImage: undefined }) })).status === 400);
const inactive = await api('POST', '/api/auth/login', { json: { userNameOrEmail: 'user1', password: 'secret123' } });
check('login usuario inactivo -> 401', inactive.status === 401, inactive.data);
const activation = lastToken('user1@test.com', 'activate');
check('confirmar correo -> 200', (await api('POST', '/api/auth/confirm-email', { json: { token: activation } })).status === 200);
check('token de activación reutilizado -> 404', (await api('POST', '/api/auth/confirm-email', { json: { token: activation } })).status === 404);
const client1 = (await api('POST', '/api/auth/login', { json: { userNameOrEmail: 'user1@test.com', password: 'secret123' } })).data.token;
check('login con email tras activar', Boolean(client1));

const client2 = (await registerAndActivate('client', person(2))).token;
const deliveryReg = await registerAndActivate('delivery', person(3));
check('registro delivery disponible', deliveryReg.register.status === 201 && deliveryReg.register.data.user.isAvailable === true, deliveryReg.register.data);
const delivery1 = deliveryReg.token;

const commerceData = (n, typeId) => ({
  userName: `shop${n}`,
  email: `shop${n}@test.com`,
  password: 'secret123',
  confirmPassword: 'secret123',
  name: `Comercio ${n}`,
  description: 'Demo',
  phone: '8090000000',
  openingTime: '08:00',
  closingTime: '22:00',
  commerceTypeId: typeId,
  logo: png(),
});
check('commerce con tipo inexistente -> 400', (await api('POST', '/api/auth/register-commerce', { form: commerceData(9, '64b000000000000000000000') })).status === 400);
const shopReg = await registerAndActivate('commerce', commerceData(1, typeA.data.id));
check('registro commerce -> user + commerce', shopReg.register.status === 201 && shopReg.register.data.commerce?.id, shopReg.register.data);
const shop1 = shopReg.token;
const shop1Id = shopReg.register.data.commerce.id;
const shop2Reg = await registerAndActivate('commerce', commerceData(2, typeA.data.id));
const shop2 = shop2Reg.token;
const shop2Id = shop2Reg.register.data.commerce.id;

// ---------- Account ----------
const meShop = await api('GET', '/api/account/me', { token: shop1 });
check('me commerce incluye commerce', meShop.status === 200 && meShop.data.commerce?.name === 'Comercio 1', meShop.data);
const meDel = await api('GET', '/api/account/me', { token: delivery1 });
check('me delivery incluye isAvailable', meDel.data.isAvailable === true, meDel.data);
const patchMe = await api('PATCH', '/api/account/me', { token: client1, form: { firstName: 'Nuevo', lastName: 'Apellido', phone: '8097777777', profileImage: png() } });
check('patch me multipart', patchMe.status === 200 && patchMe.data.firstName === 'Nuevo', patchMe.data);
const patchShop = await api('PATCH', '/api/account/me', { token: shop1, form: { email: 'shop1@test.com', phone: '8091111111', openingTime: '09:00', closingTime: '21:00', logo: png() } });
check('patch me commerce (horario + logo)', patchShop.status === 200 && patchShop.data.commerce.openingTime === '09:00', patchShop.data);

// ---------- Categorías y productos ----------
check('categoría sin description -> 400', (await api('POST', '/api/categories', { token: shop1, json: { name: 'X' } })).status === 400);
const cat1 = await api('POST', '/api/categories', { token: shop1, json: { name: 'Pizzas', description: 'Pizzas' } });
check('crear categoría -> 201', cat1.status === 201, cat1.data);
const cat2 = await api('POST', '/api/categories', { token: shop2, json: { name: 'Otros', description: 'Otros' } });
check('categoría ajena -> 404', (await api('GET', `/api/categories/${cat2.data.id}`, { token: shop1 })).status === 404);
check('client en categorías -> 403', (await api('GET', '/api/categories', { token: client1 })).status === 403);
const prodForm = (categoryId, extra = {}) => ({ name: 'Pizza', description: 'Rica', price: '100', categoryId, image: png(), ...extra });
check('producto sin imagen -> 400', (await api('POST', '/api/products', { token: shop1, form: prodForm(cat1.data.id, { image: undefined }) })).status === 400);
check('producto con categoría ajena -> 400', (await api('POST', '/api/products', { token: shop1, form: prodForm(cat2.data.id) })).status === 400);
const p1 = await api('POST', '/api/products', { token: shop1, form: prodForm(cat1.data.id) });
const p2 = await api('POST', '/api/products', { token: shop1, form: prodForm(cat1.data.id, { name: 'Refresco', price: '50.5' }) });
const pOther = await api('POST', '/api/products', { token: shop2, form: prodForm(cat2.data.id, { name: 'Ajeno' }) });
check('crear productos -> 201', p1.status === 201 && p2.status === 201 && pOther.status === 201, p1.data);
const pUpd = await api('PUT', `/api/products/${p2.data.id}`, { token: shop1, form: { name: 'Refresco', description: 'Frío', price: '50', categoryId: cat1.data.id } });
check('editar producto sin imagen conserva imagen', pUpd.status === 200 && pUpd.data.image === p2.data.image, pUpd.data);
check('producto ajeno -> 404', (await api('GET', `/api/products/${pOther.data.id}`, { token: shop1 })).status === 404);
const cats = await api('GET', '/api/categories?sortBy=name&sortDirection=asc', { token: shop1 });
check('categorías con productCount', cats.data.items[0].productCount === 2, cats.data);
const prods = await api('GET', `/api/products?categoryId=${cat1.data.id}&search=pizza&page=1&pageSize=5`, { token: shop1 });
check('productos filtro + búsqueda + paginación', prods.data.totalItems === 1 && prods.data.pageSize === 5, prods.data);

// ---------- Catálogo cliente ----------
const types = await api('GET', '/api/commerce-types?search=farm&sortBy=name', { token: client1 });
check('tipos activos con búsqueda', types.status === 200 && types.data.items.length === 1 && types.data.items[0].name === 'Farmacia', types.data);
check('commerce en catálogo de cliente -> 403', (await api('GET', '/api/commerce-types', { token: shop1 })).status === 403);
const favAdd = await api('POST', '/api/favorites', { token: client1, json: { commerceId: shop1Id } });
check('agregar favorito -> 201', favAdd.status === 201, favAdd.data);
check('favorito duplicado -> 409', (await api('POST', '/api/favorites', { token: client1, json: { commerceId: shop1Id } })).status === 409);
check('favorito no-commerce -> 404', (await api('POST', '/api/favorites', { token: client1, json: { commerceId: cat1.data.id } })).status === 404);
const list = await api('GET', `/api/commerce?commerceTypeId=${typeA.data.id}&search=comercio%201`, { token: client1 });
check('comercios por tipo + búsqueda + isFavorite', list.data.items.length === 1 && list.data.items[0].isFavorite === true, list.data);
const catalog = await api('GET', `/api/commerce/${shop1Id}/catalog`, { token: client1 });
check('catálogo agrupado por categoría', catalog.data.categories?.[0]?.products?.length === 2, catalog.data);
check('listar favoritos', (await api('GET', '/api/favorites', { token: client1 })).data.items.length === 1);
check('client puede leer tipos (admin/commerce-types) -> 200', (await api('GET', '/api/admin/commerce-types', { token: client1 })).status === 200);
check('client lee tipo por id -> 200', (await api('GET', `/api/admin/commerce-types/${typeA.data.id}`, { token: client1 })).status === 200);
check('client no crea tipos -> 403', (await api('POST', '/api/admin/commerce-types', { token: client1, form: { name: 'X', icon: png() } })).status === 403);
check('commerce no lee tipos admin -> 403', (await api('GET', '/api/admin/commerce-types', { token: shop1 })).status === 403);

// ---------- Direcciones ----------
const addressBody = { label: 'Casa', street: 'Calle 1', sector: 'Centro', city: 'SD', reference: 'Azul' };
check('dirección incompleta -> 400', (await api('POST', '/api/addresses', { token: client1, json: { label: 'X' } })).status === 400);
const addr1 = await api('POST', '/api/addresses', { token: client1, json: addressBody });
const addr2 = await api('POST', '/api/addresses', { token: client2, json: addressBody });
check('crear dirección -> 201', addr1.status === 201);
check('dirección ajena GET -> 404', (await api('GET', `/api/addresses/${addr2.data.id}`, { token: client1 })).status === 404);
check('dirección ajena PUT -> 404', (await api('PUT', `/api/addresses/${addr2.data.id}`, { token: client1, json: addressBody })).status === 404);
check('dirección ajena DELETE -> 404', (await api('DELETE', `/api/addresses/${addr2.data.id}`, { token: client1 })).status === 404);
check('actualizar dirección propia', (await api('PUT', `/api/addresses/${addr1.data.id}`, { token: client1, json: { ...addressBody, label: 'Hogar' } })).data.label === 'Hogar');

// ---------- Pedidos ----------
const order = (items, addressId = addr1.data.id) => api('POST', '/api/orders', { token: client1, json: { addressId, items } });
check('pedido sin items -> 400', (await order([])).status === 400);
check('quantity 0 -> 400', (await order([{ productId: p1.data.id, quantity: 0 }])).status === 400);
check('mezcla de comercios -> 400', (await order([{ productId: p1.data.id, quantity: 1 }, { productId: pOther.data.id, quantity: 1 }])).status === 400);
check('dirección de otro cliente -> rechazado', [400, 404].includes((await order([{ productId: p1.data.id, quantity: 1 }], addr2.data.id)).status));
const o1 = await order([{ productId: p1.data.id, quantity: 2 }, { productId: p2.data.id, quantity: 1 }]);
check('crear pedido Pending con totales (ITBIS 18%)', o1.status === 201 && o1.data.status === 'Pending' && o1.data.subtotal === 250 && o1.data.itbisAmount === 45 && o1.data.total === 295, o1.data);
const myOrders = await api('GET', '/api/orders/my-orders?status=Pending', { token: client1 });
const summary = myOrders.data.items?.[0];
check('mis pedidos con estado, comercio, total, cantidad y fecha', summary && summary.commerce.name && summary.productCount === 3 && summary.total === 295 && summary.createdAt, myOrders.data);
check('detalle de mi pedido', (await api('GET', `/api/orders/my-orders/${o1.data.id}`, { token: client1 })).status === 200);
check('pedido de otro cliente -> 404', (await api('GET', `/api/orders/my-orders/${o1.data.id}`, { token: client2 })).status === 404);

const o2 = await order([{ productId: p1.data.id, quantity: 1 }]);
const commerceOrders = await api('GET', '/api/orders/commerce', { token: shop1 });
check('pedidos del commerce del más reciente al más antiguo', commerceOrders.data.items[0].id === o2.data.id, commerceOrders.data);
const detail = await api('GET', `/api/orders/commerce/${o1.data.id}`, { token: shop1 });
check('detalle commerce canAssignDelivery', detail.data.canAssignDelivery === true, detail.data);
check('asignar por commerce no dueño -> 403', (await api('PATCH', `/api/orders/${o1.data.id}/assign-delivery`, { token: shop2 })).status === 403);
const assigned = await api('PATCH', `/api/orders/${o1.data.id}/assign-delivery`, { token: shop1 });
check('asignar delivery -> InProgress', assigned.status === 200 && assigned.data.status === 'InProgress' && assigned.data.deliveryId, assigned.data);
check('delivery quedó ocupado', (await api('GET', '/api/account/me', { token: delivery1 })).data.isAvailable === false);
check('asignar a pedido no Pending -> 400', (await api('PATCH', `/api/orders/${o1.data.id}/assign-delivery`, { token: shop1 })).status === 400);
const noDelivery = await api('PATCH', `/api/orders/${o2.data.id}/assign-delivery`, { token: shop1 });
check('sin delivery disponible -> 409', noDelivery.status === 409, noDelivery.data);

const delOrders = await api('GET', '/api/orders/delivery', { token: delivery1 });
check('pedidos asignados al delivery', delOrders.data.items.length === 1);
const delDetail = await api('GET', `/api/orders/delivery/${o1.data.id}`, { token: delivery1 });
check('delivery ve dirección en InProgress', Boolean(delDetail.data.address), delDetail.data);
const otherDelivery = (await registerAndActivate('delivery', person(4))).token;
check('completar por delivery no asignado -> 403', (await api('PATCH', `/api/orders/${o1.data.id}/complete`, { token: otherDelivery })).status === 403);
const completed = await api('PATCH', `/api/orders/${o1.data.id}/complete`, { token: delivery1 });
check('completar -> Completed sin dirección', completed.status === 200 && completed.data.status === 'Completed' && !completed.data.address, completed.data);
check('completar pedido no InProgress -> 400', (await api('PATCH', `/api/orders/${o1.data.id}/complete`, { token: delivery1 })).status === 400);
check('delivery liberado', (await api('GET', '/api/account/me', { token: delivery1 })).data.isAvailable === true);

// ---------- Admin ----------
const dash = await api('GET', '/api/admin/dashboard', { token: adminToken });
check('dashboard métricas', dash.data.orders.total === 2 && dash.data.orders.today === 2 && dash.data.products.total === 3 && dash.data.clients.active === 2, dash.data);
check('client en admin -> 403', (await api('GET', '/api/admin/dashboard', { token: client1 })).status === 403);
const clients = await api('GET', '/api/admin/users/clients?isActive=true&sortBy=orderCount&sortDirection=desc&pageSize=1', { token: adminToken });
check('listado clientes con orderCount, filtro, orden y paginación', clients.data.items[0].orderCount === 2 && clients.data.totalPages === 2, clients.data);
const dels = await api('GET', '/api/admin/users/deliveries?search=user3', { token: adminToken });
check('listado deliveries con deliveredCount', dels.data.items[0].deliveredCount === 1, dels.data);
check('listado commerces', (await api('GET', `/api/admin/users/commerces?commerceTypeId=${typeA.data.id}`, { token: adminToken })).data.totalItems === 2);
const admins = await api('GET', '/api/admin/users/admins', { token: adminToken });
const defaultAdminId = admins.data.items.find((a) => a.isDefaultAdmin).id;
check('admin por defecto no editable -> 403', (await api('PATCH', `/api/admin/users/${defaultAdminId}/status`, { token: adminToken, json: { isActive: false } })).status === 403);
const newAdminBody = { firstName: 'Ad', lastName: 'Min', userName: 'admin2', email: 'admin2@test.com', password: 'secret123', confirmPassword: 'secret123', phone: '8090000001' };
check('crear admin sin phone -> 400', (await api('POST', '/api/admin/users/admins', { token: adminToken, json: { ...newAdminBody, phone: '' } })).status === 400);
const newAdmin = await api('POST', '/api/admin/users/admins', { token: adminToken, json: newAdminBody });
check('crear admin -> 201', newAdmin.status === 201, newAdmin.data);
const admin2Token = (await api('POST', '/api/auth/login', { json: { userNameOrEmail: 'admin2', password: 'secret123' } })).data.token;
check('admin no se edita a sí mismo -> 403', (await api('PUT', `/api/admin/users/admins/${newAdmin.data.id}`, { token: admin2Token, json: { ...newAdminBody, firstName: 'X' } })).status === 403);
check('admin no cambia su estado -> 403', (await api('PATCH', `/api/admin/users/${newAdmin.data.id}/status`, { token: admin2Token, json: { isActive: false } })).status === 403);
check('editar admin -> 200', (await api('PUT', `/api/admin/users/admins/${newAdmin.data.id}`, { token: adminToken, json: { ...newAdminBody, firstName: 'Editado', password: '', confirmPassword: '' } })).data.firstName === 'Editado');
const deliveryUserId = dels.data.items[0].id;
check('inactivar usuario -> 200', (await api('PATCH', `/api/admin/users/${deliveryUserId}/status`, { token: adminToken, json: { isActive: false } })).data.isActive === false);
check('token de usuario inactivado -> 401', (await api('GET', '/api/account/me', { token: delivery1 })).status === 401);

// ---------- Configuración ----------
check('config ITBIS existe', (await api('GET', '/api/configurations/ITBIS', { token: adminToken })).data.value === '18');
check('config valor inválido -> 400', (await api('PUT', '/api/configurations/ITBIS', { token: adminToken, json: { value: 'abc' } })).status === 400);
check('config fuera de rango -> 400', (await api('PUT', '/api/configurations/ITBIS', { token: adminToken, json: { value: '150' } })).status === 400);
check('actualizar ITBIS -> 10', (await api('PUT', '/api/configurations/ITBIS', { token: adminToken, json: { key: 'ITBIS', value: '10' } })).data.value === '10');
const o3 = await order([{ productId: p1.data.id, quantity: 1 }]);
check('pedido usa ITBIS vigente', o3.data.itbisPercentage === 10 && o3.data.total === 110, o3.data);
check('listar configuraciones', (await api('GET', '/api/configurations', { token: adminToken })).data.totalItems >= 1);

// ---------- Recuperar contraseña ----------
check('forgot-password -> 200', (await api('POST', '/api/auth/forgot-password', { json: { userNameOrEmail: 'user2' } })).status === 200);
const resetToken = lastToken('user2@test.com', 'reset-password');
check('reset con contraseñas distintas -> 400', (await api('POST', '/api/auth/reset-password', { json: { token: resetToken, password: 'nueva123', confirmPassword: 'otra' } })).status === 400);
check('reset -> 200', (await api('POST', '/api/auth/reset-password', { json: { token: resetToken, password: 'nueva123', confirmPassword: 'nueva123' } })).status === 200);
check('reset token reutilizado -> 400', (await api('POST', '/api/auth/reset-password', { json: { token: resetToken, password: 'nueva123', confirmPassword: 'nueva123' } })).status === 400);
check('login con nueva contraseña', (await api('POST', '/api/auth/login', { json: { userNameOrEmail: 'user2', password: 'nueva123' } })).status === 200);

// ---------- Borrar favorito, dirección, categoría, producto ----------
check('remover favorito -> 204', (await api('DELETE', `/api/favorites/${shop1Id}`, { token: client1 })).status === 204);
check('remover favorito inexistente -> 404', (await api('DELETE', `/api/favorites/${shop1Id}`, { token: client1 })).status === 404);
check('eliminar producto -> 204', (await api('DELETE', `/api/products/${p2.data.id}`, { token: shop1 })).status === 204);

// ---------- Cascada de tipo de comercio ----------
const cascade = await api('DELETE', `/api/admin/commerce-types/${typeA.data.id}`, { token: adminToken });
const leftovers = await Promise.all([
  models.Commerce.countDocuments({ _id: { $in: [shop1Id, shop2Id] } }),
  models.Product.countDocuments(),
  models.Category.countDocuments(),
  models.Order.countDocuments(),
  models.User.countDocuments({ userName: { $in: ['shop1', 'shop2'] } }),
]);
check('hard delete en cascada del tipo', cascade.status === 204 && leftovers.every((n) => n === 0), leftovers);
check('tipo B sigue existiendo', (await api('GET', `/api/admin/commerce-types/${typeB.data.id}`, { token: adminToken })).status === 200);

// =================== Web ===================
console.log('== Web ==');
async function web(method, path, cookie, form) {
  const headers = { Cookie: cookie || '' };
  let body;
  if (form) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
    body = new URLSearchParams(form).toString();
  }
  const res = await fetch(base + path, { method, headers, body, redirect: 'manual' });
  const setCookie = res.headers.get('set-cookie');
  const html = await res.text();
  return { status: res.status, location: res.headers.get('location'), cookie: setCookie ? setCookie.split(';')[0] : cookie, html };
}
async function webLogin(userNameOrEmail, password) {
  const r = await web('POST', '/login', '', { userNameOrEmail, password });
  return r;
}

check('GET /login 200', (await web('GET', '/login')).status === 200);
check('login web campos requeridos -> 400', (await web('POST', '/login', '', {})).status === 400);
check('login web credenciales malas -> mensaje', (await web('POST', '/login', '', { userNameOrEmail: 'admin', password: 'x' })).html.includes('incorrectos'));
check('ruta protegida sin sesión -> /login', (await web('GET', '/admin')).location === '/login');

// Datos frescos para las pantallas web
const typeWeb = await api('POST', '/api/admin/commerce-types', { token: adminToken, form: { name: 'Pizzerías', description: 'Pizza', icon: png() } });
const shopW = await registerAndActivate('commerce', commerceData(5, typeWeb.data.id));
const catW = await api('POST', '/api/categories', { token: shopW.token, json: { name: 'Pizzas', description: 'Pizzas' } });
const prodW = await api('POST', '/api/products', { token: shopW.token, form: prodForm(catW.data.id) });
const delW = await registerAndActivate('delivery', person(6));

const adminWeb = await webLogin('admin', env.defaultAdmin.password);
check('login web admin -> /admin', adminWeb.location === '/admin', adminWeb);
check('login con sesión -> redirige al home', (await web('GET', '/login', adminWeb.cookie)).location === '/admin');
for (const path of ['/admin', '/admin/clients', '/admin/deliveries', '/admin/commerces', '/admin/configuration', '/admin/configuration/edit', '/admin/admins', '/admin/admins/create', `/admin/admins/${newAdmin.data.id}/edit`, '/admin/commerce-types', '/admin/commerce-types/create', `/admin/commerce-types/${typeWeb.data.id}/edit`, `/admin/commerce-types/${typeWeb.data.id}/delete`]) {
  const r = await web('GET', path, adminWeb.cookie);
  check(`admin GET ${path} -> 200`, r.status === 200, r.status);
}
check('admin en ruta de cliente -> 403', (await web('GET', '/client', adminWeb.cookie)).status === 403);
check('web ITBIS inválido -> 400', (await web('POST', '/admin/configuration/edit', adminWeb.cookie, { value: '' })).status === 400);
check('web ITBIS -> 18', (await web('POST', '/admin/configuration/edit', adminWeb.cookie, { value: '18' })).location === '/admin/configuration');
const adminEditBody = { firstName: 'Ed', lastName: 'Web', idCard: '00100000001', email: 'admin2@test.com', userName: 'admin2' };
check('web editar admin sin contraseña -> 400', (await web('POST', `/admin/admins/${newAdmin.data.id}/edit`, adminWeb.cookie, adminEditBody)).status === 400);
check('web editar admin completo -> listado', (await web('POST', `/admin/admins/${newAdmin.data.id}/edit`, adminWeb.cookie, { ...adminEditBody, password: 'secret123', confirmPassword: 'secret123' })).location === '/admin/admins');
check('web crear admin completo -> listado', (await web('POST', '/admin/admins/create', adminWeb.cookie, { firstName: 'a', lastName: 'b', idCard: '00100000002', userName: 'admin4', email: 'a4@test.com', password: 'secret123', confirmPassword: 'secret123' })).location === '/admin/admins');
check('web admin no edita al admin por defecto', (await web('GET', `/admin/admins/${defaultAdminId}/edit`, adminWeb.cookie)).location === '/admin/admins');
check('web crear admin sin cédula -> 400', (await web('POST', '/admin/admins/create', adminWeb.cookie, { firstName: 'a', lastName: 'b', userName: 'admin3', email: 'a3@test.com', password: 'secret123', confirmPassword: 'secret123' })).status === 400);

const clientWeb = await webLogin('user1', 'secret123');
check('login web cliente -> /client', clientWeb.location === '/client', clientWeb);
const cc = clientWeb.cookie;
for (const path of ['/client', `/client/commerces?type=${typeWeb.data.id}`, `/client/commerces/${shopW.register.data.commerce.id}/catalog`, '/client/profile', '/client/orders', '/client/addresses', '/client/addresses/create', `/client/addresses/${addr1.data.id}/edit`, `/client/addresses/${addr1.data.id}/delete`, '/client/favorites']) {
  const r = await web('GET', path, cc);
  check(`cliente GET ${path} -> 200`, r.status === 200, r.status);
}
check('web dirección incompleta -> 400', (await web('POST', '/client/addresses/create', cc, { label: 'x' })).status === 400);
const shopWId = shopW.register.data.commerce.id;
check('web favorito toggle', (await web('POST', `/client/favorites/${shopWId}/toggle`, cc, { returnTo: '/client/favorites' })).location === '/client/favorites');
check('web agregar al carrito', (await web('POST', `/client/commerces/${shopWId}/cart/add`, cc, { productId: prodW.data.id })).status === 302);
const catalogHtml = (await web('GET', `/client/commerces/${shopWId}/catalog`, cc)).html;
check('catálogo muestra producto en el pedido', catalogHtml.includes('En tu pedido') && catalogHtml.includes('/client/checkout'));
const checkoutPage = await web('GET', '/client/checkout', cc);
check('checkout muestra ITBIS y total', checkoutPage.status === 200 && checkoutPage.html.includes('ITBIS (18%)') && checkoutPage.html.includes('118.00'), checkoutPage.status);
const place = await web('POST', '/client/checkout', cc, { addressId: addr1.data.id });
check('web crear pedido -> home cliente', place.location === '/client', place);
const webOrder = await models.Order.findOne({ commerce: shopWId }).lean();
check('pedido web Pending con ITBIS', webOrder?.status === 'Pending' && webOrder.total === 118, webOrder);
check('cliente GET detalle de pedido -> 200', (await web('GET', `/client/orders/${webOrder._id}`, cc)).status === 200);
check('carrito vacío tras pedir', (await web('GET', '/client/checkout', cc)).location === '/client');

const shopWeb = await webLogin(shopW.register.data.user.userName, 'secret123');
const sc = shopWeb.cookie;
for (const path of ['/commerce', '/commerce?status=Pending', `/commerce/orders/${webOrder._id}`, '/commerce/profile', '/commerce/categories', '/commerce/categories/create', `/commerce/categories/${catW.data.id}/edit`, `/commerce/categories/${catW.data.id}/delete`, '/commerce/products', '/commerce/products/create', `/commerce/products/${prodW.data.id}/edit`, `/commerce/products/${prodW.data.id}/delete`]) {
  const r = await web('GET', path, sc);
  check(`comercio GET ${path} -> 200`, r.status === 200, r.status);
}
check('web perfil comercio sin teléfono -> 400', (await web('POST', '/commerce/profile', sc, { email: 'x@test.com', phone: '', openingTime: '08:00', closingTime: '20:00' })).status === 400);
check('web categoría vacía -> 400', (await web('POST', '/commerce/categories/create', sc, { name: '' })).status === 400);
const assignWeb = await web('POST', `/commerce/orders/${webOrder._id}/assign-delivery`, sc);
check('web asignar delivery', assignWeb.status === 302 && (await models.Order.findById(webOrder._id)).status === 'InProgress');

// El delivery asignado es el disponible más antiguo; se inicia sesión con ese usuario
const assignedDelivery = await models.User.findById((await models.Order.findById(webOrder._id)).delivery).lean();
check('delivery web disponible existe', Boolean(assignedDelivery && delW.token));
const delWeb = await webLogin(assignedDelivery.userName, 'secret123');
const dc = delWeb.cookie;
for (const path of ['/delivery', `/delivery/orders/${webOrder._id}`, '/delivery/profile']) {
  const r = await web('GET', path, dc);
  check(`delivery GET ${path} -> 200`, r.status === 200, r.status);
}
check('delivery ve dirección en proceso', (await web('GET', `/delivery/orders/${webOrder._id}`, dc)).html.includes('Dirección de entrega'));
await web('POST', `/delivery/orders/${webOrder._id}/complete`, dc);
check('delivery no ve dirección completado', !(await web('GET', `/delivery/orders/${webOrder._id}`, dc)).html.includes('Dirección de entrega'));
check('web perfil delivery sin nombre -> 400', (await web('POST', '/delivery/profile', dc, { firstName: '', lastName: 'x', phone: '8091234567' })).status === 400);
const logout = await web('POST', '/logout', dc);
check('logout -> /login y sesión destruida', logout.location === '/login' && (await web('GET', '/delivery', dc)).location === '/login');
check('Swagger UI disponible', (await fetch(`${base}/api-docs/`)).status === 200);

console.log(`\n${passed} PASS, ${failures.length} FAIL`);
server.close();
await disconnectDB();
await replSet.stop();
for (const file of listUploads()) {
  if (!uploadsBefore.has(file) && fs.statSync(file).isFile()) fs.unlinkSync(file);
}
process.exit(failures.length ? 1 : 0);
