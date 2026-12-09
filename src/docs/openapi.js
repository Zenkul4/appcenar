// Especificación OpenAPI 3 de ApiCenar (servida en /api-docs con swagger-ui-express).
import { env } from '../config/env.js';

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const jsonBody = (schema, required = true) => ({ required, content: { 'application/json': { schema } } });
const formBody = (properties, requiredFields) => ({
  required: true,
  content: { 'multipart/form-data': { schema: { type: 'object', properties, required: requiredFields } } },
});
const ok = (description, schema) => ({ description, content: schema ? { 'application/json': { schema } } : undefined });
const err = (code) => ({ $ref: `#/components/responses/E${code}` });
const errors = (...codes) => Object.fromEntries(codes.map((c) => [c, err(c)]));
const pathId = (name = 'id') => ({ name, in: 'path', required: true, schema: { type: 'string' } });
const listParams = (...extra) => [
  { $ref: '#/components/parameters/page' },
  { $ref: '#/components/parameters/pageSize' },
  { $ref: '#/components/parameters/search' },
  { $ref: '#/components/parameters/sortBy' },
  { $ref: '#/components/parameters/sortDirection' },
  ...extra,
];
const q = (name, description, schema = { type: 'string' }) => ({ name, in: 'query', schema, description });
const statusParam = q('status', 'Filtro por estado', { type: 'string', enum: ['Pending', 'InProgress', 'Completed'] });
const isActiveParam = q('isActive', 'Filtro por estado activo', { type: 'boolean' });
const page = (itemSchema) => ({
  allOf: [ref('Page'), { type: 'object', properties: { items: { type: 'array', items: itemSchema } } }],
});
const secured = [{ bearerAuth: [] }];
const op = (tag, summary, extra) => ({ tags: [tag], summary, security: secured, ...extra });
const pub = (tag, summary, extra) => ({ tags: [tag], summary, security: [], ...extra });

const str = { type: 'string' };
const bin = { type: 'string', format: 'binary' };
const personFields = {
  firstName: str,
  lastName: str,
  userName: str,
  email: { type: 'string', format: 'email' },
  password: { type: 'string', format: 'password' },
  confirmPassword: { type: 'string', format: 'password' },
  phone: str,
  profileImage: bin,
};

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ApiCenar',
    version: '1.0.0',
    description:
      'API REST de la plataforma de pedidos AppCenar. Autentíquese con **POST /api/auth/login** y use el botón **Authorize** con el token JWT. ' +
      'Todos los listados aceptan page, pageSize, search, sortBy, sortDirection y filtros propios.',
  },
  servers: [{ url: env.appUrl }],
  tags: [
    { name: 'Auth' },
    { name: 'Account' },
    { name: 'Commerce catalog (Client)' },
    { name: 'Orders' },
    { name: 'Addresses' },
    { name: 'Favorites' },
    { name: 'Categories' },
    { name: 'Products' },
    { name: 'Admin Dashboard' },
    { name: 'Admin Users' },
    { name: 'Configurations' },
    { name: 'Commerce Types' },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    parameters: {
      page: { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
      pageSize: { name: 'pageSize', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 } },
      search: { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Texto a buscar' },
      sortBy: { name: 'sortBy', in: 'query', schema: { type: 'string' }, description: 'Campo de ordenamiento (p. ej. name, createdAt)' },
      sortDirection: { name: 'sortDirection', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
    },
    responses: {
      E400: { description: 'Bad Request: datos inválidos', content: { 'application/json': { schema: ref('Error') } } },
      E401: { description: 'Unauthorized: sin token, token inválido/expirado o credenciales inválidas', content: { 'application/json': { schema: ref('Error') } } },
      E403: { description: 'Forbidden: el rol no tiene permiso', content: { 'application/json': { schema: ref('Error') } } },
      E404: { description: 'Not Found', content: { 'application/json': { schema: ref('Error') } } },
      E409: { description: 'Conflict', content: { 'application/json': { schema: ref('Error') } } },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          status: { type: 'integer' },
          message: str,
          errors: { type: 'array', items: { type: 'object', properties: { field: str, message: str } } },
        },
      },
      Message: { type: 'object', properties: { message: str } },
      Page: {
        type: 'object',
        properties: {
          items: { type: 'array', items: {} },
          page: { type: 'integer' },
          pageSize: { type: 'integer' },
          totalItems: { type: 'integer' },
          totalPages: { type: 'integer' },
          sortBy: str,
          sortDirection: str,
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['userNameOrEmail', 'password'],
        properties: { userNameOrEmail: { type: 'string', example: 'admin' }, password: { type: 'string', example: 'P@ssw0rd!' } },
      },
      LoginResponse: {
        type: 'object',
        properties: {
          token: str,
          expiresAt: { type: 'string', format: 'date-time' },
          user: { type: 'object', properties: { id: str, userName: str, email: str, role: str } },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: str,
          firstName: str,
          lastName: str,
          userName: str,
          email: str,
          phone: str,
          idCard: str,
          profileImage: str,
          role: { type: 'string', enum: ['Admin', 'Client', 'Delivery', 'Commerce'] },
          isActive: { type: 'boolean' },
          isAvailable: { type: 'boolean', description: 'Solo Delivery' },
          commerce: ref('Commerce'),
        },
      },
      CommerceType: {
        type: 'object',
        properties: { id: str, name: str, description: str, icon: str, isActive: { type: 'boolean' }, commerceCount: { type: 'integer' } },
      },
      Commerce: {
        type: 'object',
        properties: {
          id: str,
          userId: str,
          name: str,
          description: str,
          logo: str,
          phone: str,
          email: str,
          openingTime: { type: 'string', example: '08:00' },
          closingTime: { type: 'string', example: '22:00' },
          commerceTypeId: str,
          isActive: { type: 'boolean' },
          isFavorite: { type: 'boolean' },
          orderCount: { type: 'integer' },
        },
      },
      Product: {
        type: 'object',
        properties: { id: str, name: str, description: str, price: { type: 'number' }, image: str, categoryId: str, isActive: { type: 'boolean' } },
      },
      Catalog: {
        type: 'object',
        properties: {
          commerce: ref('Commerce'),
          categories: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                category: { type: 'object', properties: { id: str, name: str, description: str } },
                products: { type: 'array', items: ref('Product') },
              },
            },
          },
        },
      },
      Category: {
        type: 'object',
        properties: { id: str, name: str, description: str, productCount: { type: 'integer' } },
      },
      CategoryRequest: {
        type: 'object',
        required: ['name', 'description'],
        properties: { name: { type: 'string', example: 'Pizzas' }, description: { type: 'string', example: 'Categoría de pizzas' } },
      },
      Address: {
        type: 'object',
        properties: { id: str, label: str, street: str, sector: str, city: str, reference: str },
      },
      AddressRequest: {
        type: 'object',
        required: ['label', 'street', 'sector', 'city', 'reference'],
        properties: {
          label: { type: 'string', example: 'Casa' },
          street: { type: 'string', example: 'Calle 27 #10' },
          sector: { type: 'string', example: 'Mirador Norte' },
          city: { type: 'string', example: 'Santo Domingo' },
          reference: { type: 'string', example: 'Apt 3B' },
        },
      },
      CreateOrderRequest: {
        type: 'object',
        required: ['addressId', 'items'],
        properties: {
          addressId: str,
          items: {
            type: 'array',
            minItems: 1,
            items: { type: 'object', required: ['productId', 'quantity'], properties: { productId: str, quantity: { type: 'integer', minimum: 1 } } },
          },
        },
      },
      OrderSummary: {
        type: 'object',
        properties: {
          id: str,
          status: { type: 'string', enum: ['Pending', 'InProgress', 'Completed'] },
          commerce: { type: 'object', properties: { id: str, name: str, logo: str } },
          total: { type: 'number' },
          productCount: { type: 'integer' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      OrderDetail: {
        type: 'object',
        properties: {
          id: str,
          status: str,
          commerceId: str,
          clientId: str,
          addressId: str,
          deliveryId: str,
          address: { ...ref('AddressRequest'), description: 'Se omite para el Delivery cuando el pedido está Completed' },
          items: {
            type: 'array',
            items: { type: 'object', properties: { productId: str, name: str, image: str, price: { type: 'number' }, quantity: { type: 'integer' }, lineTotal: { type: 'number' } } },
          },
          subtotal: { type: 'number', example: 850 },
          itbisPercentage: { type: 'number', example: 18 },
          itbisAmount: { type: 'number', example: 153 },
          total: { type: 'number', example: 1003 },
          canAssignDelivery: { type: 'boolean', description: 'Solo Commerce: true si está Pending' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Dashboard: {
        type: 'object',
        properties: {
          orders: { type: 'object', properties: { total: { type: 'integer' }, today: { type: 'integer' } } },
          commerces: { type: 'object', properties: { active: { type: 'integer' }, inactive: { type: 'integer' } } },
          clients: { type: 'object', properties: { active: { type: 'integer' }, inactive: { type: 'integer' } } },
          deliveries: { type: 'object', properties: { active: { type: 'integer' }, inactive: { type: 'integer' } } },
          products: { type: 'object', properties: { total: { type: 'integer' } } },
        },
      },
      AdminRequest: {
        type: 'object',
        required: ['firstName', 'lastName', 'userName', 'email', 'password', 'confirmPassword', 'phone'],
        properties: {
          firstName: { type: 'string', example: 'Juan' },
          lastName: { type: 'string', example: 'Pérez' },
          userName: { type: 'string', example: 'juan.admin' },
          email: { type: 'string', example: 'juan.admin@appcenar.com' },
          password: { type: 'string', example: 'P@ssw0rd!' },
          confirmPassword: { type: 'string', example: 'P@ssw0rd!' },
          phone: { type: 'string', example: '8090000000' },
          idCard: { type: 'string', example: '00112345678' },
        },
      },
      Configuration: {
        type: 'object',
        properties: { id: str, key: str, value: str, type: { type: 'string', enum: ['number', 'string', 'boolean'] }, min: { type: 'number' }, max: { type: 'number' }, description: str },
      },
    },
  },
  paths: {
    // ===== Auth =====
    '/api/auth/login': {
      post: pub('Auth', 'Login con userName o email', {
        requestBody: jsonBody(ref('LoginRequest')),
        responses: { 200: ok('Autenticación exitosa', ref('LoginResponse')), ...errors(400, 401) },
      }),
    },
    '/api/auth/register-client': {
      post: pub('Auth', 'Registrar cliente (inactivo + correo de activación)', {
        requestBody: formBody(personFields, Object.keys(personFields)),
        responses: { 201: ok('Creado'), ...errors(400, 409) },
      }),
    },
    '/api/auth/register-delivery': {
      post: pub('Auth', 'Registrar delivery (inactivo, disponible para asignaciones)', {
        requestBody: formBody(personFields, Object.keys(personFields)),
        responses: { 201: ok('Creado'), ...errors(400, 409) },
      }),
    },
    '/api/auth/register-commerce': {
      post: pub('Auth', 'Registrar comercio (usuario + perfil de comercio, inactivo)', {
        requestBody: formBody(
          {
            userName: str,
            email: str,
            password: { type: 'string', format: 'password' },
            confirmPassword: { type: 'string', format: 'password' },
            name: str,
            description: str,
            phone: str,
            openingTime: { type: 'string', example: '08:00' },
            closingTime: { type: 'string', example: '22:00' },
            commerceTypeId: str,
            logo: bin,
          },
          ['userName', 'email', 'password', 'confirmPassword', 'name', 'phone', 'openingTime', 'closingTime', 'commerceTypeId', 'logo']
        ),
        responses: { 201: ok('Creado'), ...errors(400, 409) },
      }),
    },
    '/api/auth/confirm-email': {
      post: pub('Auth', 'Confirmar cuenta con el token de activación', {
        requestBody: jsonBody({ type: 'object', required: ['token'], properties: { token: str } }),
        responses: { 200: ok('Cuenta activada', ref('Message')), ...errors(400, 404) },
      }),
    },
    '/api/auth/forgot-password': {
      post: pub('Auth', 'Solicitar recuperación de contraseña', {
        requestBody: jsonBody({ type: 'object', required: ['userNameOrEmail'], properties: { userNameOrEmail: str } }),
        responses: { 200: ok('Correo enviado si el usuario existe', ref('Message')), ...errors(400) },
      }),
    },
    '/api/auth/reset-password': {
      post: pub('Auth', 'Restablecer contraseña con el token del correo', {
        requestBody: jsonBody({
          type: 'object',
          required: ['token', 'password', 'confirmPassword'],
          properties: { token: str, password: str, confirmPassword: str },
        }),
        responses: { 200: ok('Contraseña actualizada', ref('Message')), ...errors(400) },
      }),
    },

    // ===== Account =====
    '/api/account/me': {
      get: op('Account', 'Perfil del usuario autenticado (Commerce incluye su comercio, Delivery incluye isAvailable)', {
        responses: { 200: ok('Perfil', ref('User')), ...errors(401) },
      }),
      patch: op('Account', 'Actualizar perfil (contrato según rol)', {
        description:
          '**Client / Delivery / Admin:** firstName, lastName, phone, profileImage (opcional).  \n**Commerce:** email, phone, openingTime, closingTime, logo (opcional).',
        requestBody: formBody(
          { firstName: str, lastName: str, phone: str, profileImage: bin, email: str, openingTime: str, closingTime: str, logo: bin },
          []
        ),
        responses: { 200: ok('Perfil actualizado', ref('User')), ...errors(400, 401, 409) },
      }),
    },

    // ===== Catalog =====
    '/api/commerce-types': {
      get: op('Commerce catalog (Client)', 'Tipos de comercio activos (nombre e icono)', {
        parameters: listParams(),
        responses: { 200: ok('Listado', page(ref('CommerceType'))), ...errors(401, 403) },
      }),
    },
    '/api/commerce': {
      get: op('Commerce catalog (Client)', 'Comercios activos por tipo, con isFavorite', {
        parameters: listParams(q('commerceTypeId', 'Tipo de comercio')),
        responses: { 200: ok('Listado', page(ref('Commerce'))), ...errors(400, 401, 403) },
      }),
    },
    '/api/commerce/{commerceId}/catalog': {
      get: op('Commerce catalog (Client)', 'Catálogo agrupado por categorías (solo productos activos)', {
        parameters: [pathId('commerceId')],
        responses: { 200: ok('Catálogo', ref('Catalog')), ...errors(401, 403, 404) },
      }),
    },

    // ===== Orders =====
    '/api/orders': {
      post: op('Orders', 'Crear pedido (Client) - calcula subtotal, ITBIS y total', {
        requestBody: jsonBody(ref('CreateOrderRequest')),
        responses: { 201: ok('Pedido creado en Pending', ref('OrderDetail')), ...errors(400, 401, 403, 404) },
      }),
    },
    '/api/orders/my-orders': {
      get: op('Orders', 'Mis pedidos (Client)', {
        parameters: listParams(statusParam),
        responses: { 200: ok('Listado', page(ref('OrderSummary'))), ...errors(401, 403) },
      }),
    },
    '/api/orders/my-orders/{id}': {
      get: op('Orders', 'Detalle de mi pedido (Client)', {
        parameters: [pathId()],
        responses: { 200: ok('Detalle', ref('OrderDetail')), ...errors(401, 403, 404) },
      }),
    },
    '/api/orders/commerce': {
      get: op('Orders', 'Pedidos del comercio (más reciente primero)', {
        parameters: listParams(statusParam),
        responses: { 200: ok('Listado', page(ref('OrderSummary'))), ...errors(401, 403) },
      }),
    },
    '/api/orders/commerce/{id}': {
      get: op('Orders', 'Detalle de pedido del comercio (canAssignDelivery)', {
        parameters: [pathId()],
        responses: { 200: ok('Detalle', ref('OrderDetail')), ...errors(401, 403, 404) },
      }),
    },
    '/api/orders/{id}/assign-delivery': {
      patch: op('Orders', 'Asignar automáticamente el primer delivery disponible (Commerce dueño)', {
        parameters: [pathId()],
        responses: { 200: ok('Pedido InProgress', ref('OrderDetail')), ...errors(400, 401, 403, 404, 409) },
      }),
    },
    '/api/orders/delivery': {
      get: op('Orders', 'Pedidos asignados al delivery', {
        parameters: listParams(statusParam),
        responses: { 200: ok('Listado', page(ref('OrderSummary'))), ...errors(401, 403) },
      }),
    },
    '/api/orders/delivery/{id}': {
      get: op('Orders', 'Detalle para el delivery (dirección solo si InProgress)', {
        parameters: [pathId()],
        responses: { 200: ok('Detalle', ref('OrderDetail')), ...errors(401, 403, 404) },
      }),
    },
    '/api/orders/{id}/complete': {
      patch: op('Orders', 'Completar pedido (delivery asignado) y liberar al delivery', {
        parameters: [pathId()],
        responses: { 200: ok('Pedido Completed', ref('OrderDetail')), ...errors(400, 401, 403, 404) },
      }),
    },

    // ===== Addresses =====
    '/api/addresses': {
      get: op('Addresses', 'Mis direcciones', {
        parameters: listParams(q('city', 'Filtro por ciudad'), q('sector', 'Filtro por sector')),
        responses: { 200: ok('Listado', page(ref('Address'))), ...errors(401, 403) },
      }),
      post: op('Addresses', 'Crear dirección', {
        requestBody: jsonBody(ref('AddressRequest')),
        responses: { 201: ok('Creada', ref('Address')), ...errors(400, 401, 403) },
      }),
    },
    '/api/addresses/{id}': {
      get: op('Addresses', 'Obtener dirección', { parameters: [pathId()], responses: { 200: ok('Dirección', ref('Address')), ...errors(401, 403, 404) } }),
      put: op('Addresses', 'Actualizar dirección', {
        parameters: [pathId()],
        requestBody: jsonBody(ref('AddressRequest')),
        responses: { 200: ok('Actualizada', ref('Address')), ...errors(400, 401, 403, 404) },
      }),
      delete: op('Addresses', 'Eliminar dirección', { parameters: [pathId()], responses: { 204: { description: 'Eliminada' }, ...errors(401, 403, 404) } }),
    },

    // ===== Favorites =====
    '/api/favorites': {
      get: op('Favorites', 'Mis comercios favoritos', { parameters: listParams(), responses: { 200: ok('Listado'), ...errors(401, 403) } }),
      post: op('Favorites', 'Agregar comercio a favoritos', {
        requestBody: jsonBody({ type: 'object', required: ['commerceId'], properties: { commerceId: str } }),
        responses: { 201: ok('Agregado'), ...errors(400, 401, 403, 404, 409) },
      }),
    },
    '/api/favorites/{commerceId}': {
      delete: op('Favorites', 'Remover favorito', { parameters: [pathId('commerceId')], responses: { 204: { description: 'Removido' }, ...errors(401, 403, 404) } }),
    },

    // ===== Categories =====
    '/api/categories': {
      get: op('Categories', 'Mis categorías (con productCount)', { parameters: listParams(), responses: { 200: ok('Listado', page(ref('Category'))), ...errors(401, 403) } }),
      post: op('Categories', 'Crear categoría', {
        requestBody: jsonBody(ref('CategoryRequest')),
        responses: { 201: ok('Creada', ref('Category')), ...errors(400, 401, 403) },
      }),
    },
    '/api/categories/{id}': {
      get: op('Categories', 'Obtener categoría', { parameters: [pathId()], responses: { 200: ok('Categoría', ref('Category')), ...errors(401, 403, 404) } }),
      put: op('Categories', 'Actualizar categoría', {
        parameters: [pathId()],
        requestBody: jsonBody(ref('CategoryRequest')),
        responses: { 200: ok('Actualizada', ref('Category')), ...errors(400, 401, 403, 404) },
      }),
      delete: op('Categories', 'Eliminar categoría (y sus productos)', { parameters: [pathId()], responses: { 204: { description: 'Eliminada' }, ...errors(401, 403, 404) } }),
    },

    // ===== Products =====
    '/api/products': {
      get: op('Products', 'Mis productos', {
        parameters: listParams(q('categoryId', 'Filtro por categoría'), isActiveParam),
        responses: { 200: ok('Listado', page(ref('Product'))), ...errors(401, 403) },
      }),
      post: op('Products', 'Crear producto (todos los campos requeridos)', {
        requestBody: formBody(
          { name: str, description: str, price: { type: 'number' }, categoryId: str, isActive: { type: 'boolean' }, image: bin },
          ['name', 'description', 'price', 'categoryId', 'image']
        ),
        responses: { 201: ok('Creado', ref('Product')), ...errors(400, 401, 403) },
      }),
    },
    '/api/products/{id}': {
      get: op('Products', 'Obtener producto', { parameters: [pathId()], responses: { 200: ok('Producto', ref('Product')), ...errors(401, 403, 404) } }),
      put: op('Products', 'Actualizar producto (imagen opcional)', {
        parameters: [pathId()],
        requestBody: formBody(
          { name: str, description: str, price: { type: 'number' }, categoryId: str, isActive: { type: 'boolean' }, image: bin },
          ['name', 'description', 'price', 'categoryId']
        ),
        responses: { 200: ok('Actualizado', ref('Product')), ...errors(400, 401, 403, 404) },
      }),
      delete: op('Products', 'Eliminar producto', { parameters: [pathId()], responses: { 204: { description: 'Eliminado' }, ...errors(401, 403, 404) } }),
    },

    // ===== Admin =====
    '/api/admin/dashboard': {
      get: op('Admin Dashboard', 'Indicadores del administrador', { responses: { 200: ok('Métricas', ref('Dashboard')), ...errors(401, 403) } }),
    },
    '/api/admin/users/clients': {
      get: op('Admin Users', 'Listado de clientes (con orderCount)', { parameters: listParams(isActiveParam), responses: { 200: ok('Listado', page(ref('User'))), ...errors(401, 403) } }),
    },
    '/api/admin/users/deliveries': {
      get: op('Admin Users', 'Listado de deliveries (con deliveredCount)', {
        parameters: listParams(isActiveParam, q('isAvailable', 'Filtro por disponibilidad', { type: 'boolean' })),
        responses: { 200: ok('Listado', page(ref('User'))), ...errors(401, 403) },
      }),
    },
    '/api/admin/users/commerces': {
      get: op('Admin Users', 'Listado de comercios (con orderCount)', {
        parameters: listParams(isActiveParam, q('commerceTypeId', 'Filtro por tipo')),
        responses: { 200: ok('Listado', page(ref('Commerce'))), ...errors(401, 403) },
      }),
    },
    '/api/admin/users/admins': {
      get: op('Admin Users', 'Listado de administradores', { parameters: listParams(isActiveParam), responses: { 200: ok('Listado', page(ref('User'))), ...errors(401, 403) } }),
      post: op('Admin Users', 'Crear administrador', {
        requestBody: jsonBody(ref('AdminRequest')),
        responses: { 201: ok('Creado', ref('User')), ...errors(400, 401, 403, 409) },
      }),
    },
    '/api/admin/users/admins/{id}': {
      put: op('Admin Users', 'Actualizar administrador (no el propio ni el admin por defecto)', {
        description: 'password y confirmPassword son opcionales al editar.',
        parameters: [pathId()],
        requestBody: jsonBody(ref('AdminRequest')),
        responses: { 200: ok('Actualizado', ref('User')), ...errors(400, 401, 403, 404, 409) },
      }),
    },
    '/api/admin/users/{id}/status': {
      patch: op('Admin Users', 'Activar / inactivar usuario', {
        parameters: [pathId()],
        requestBody: jsonBody({ type: 'object', required: ['isActive'], properties: { isActive: { type: 'boolean' } } }),
        responses: { 200: ok('Estado actualizado', ref('User')), ...errors(400, 401, 403, 404) },
      }),
    },
    '/api/configurations': {
      get: op('Configurations', 'Listado de configuraciones', { parameters: listParams(), responses: { 200: ok('Listado', page(ref('Configuration'))), ...errors(401, 403) } }),
    },
    '/api/configurations/{key}': {
      get: op('Configurations', 'Obtener configuración por key', {
        parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string', example: 'ITBIS' } }],
        responses: { 200: ok('Configuración', ref('Configuration')), ...errors(401, 403, 404) },
      }),
      put: op('Configurations', 'Actualizar configuración (valida según su tipo)', {
        parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string', example: 'ITBIS' } }],
        requestBody: jsonBody({ type: 'object', required: ['value'], properties: { key: { type: 'string', example: 'ITBIS' }, value: { type: 'string', example: '18' } } }),
        responses: { 200: ok('Actualizada', ref('Configuration')), ...errors(400, 401, 403, 404) },
      }),
    },
    '/api/admin/commerce-types': {
      get: op('Commerce Types', 'Listado de tipos de comercio (lectura: Admin y Client)', {
        parameters: listParams(isActiveParam),
        responses: { 200: ok('Listado', page(ref('CommerceType'))), ...errors(401, 403) },
      }),
      post: op('Commerce Types', 'Crear tipo de comercio', {
        requestBody: formBody({ name: str, description: str, isActive: { type: 'boolean' }, icon: bin }, ['name', 'icon']),
        responses: { 201: ok('Creado', ref('CommerceType')), ...errors(400, 401, 403) },
      }),
    },
    '/api/admin/commerce-types/{id}': {
      get: op('Commerce Types', 'Obtener tipo de comercio (lectura: Admin y Client)', { parameters: [pathId()], responses: { 200: ok('Tipo', ref('CommerceType')), ...errors(401, 403, 404) } }),
      put: op('Commerce Types', 'Actualizar tipo de comercio (icono opcional)', {
        parameters: [pathId()],
        requestBody: formBody({ name: str, description: str, isActive: { type: 'boolean' }, icon: bin }, ['name']),
        responses: { 200: ok('Actualizado', ref('CommerceType')), ...errors(400, 401, 403, 404) },
      }),
      delete: op('Commerce Types', 'Eliminar tipo (hard delete en cascada: comercios, productos, categorías, pedidos, favoritos)', {
        parameters: [pathId()],
        responses: { 204: { description: 'Eliminado' }, ...errors(401, 403, 404) },
      }),
    },
  },
};
