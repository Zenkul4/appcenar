# Requisitos → implementación

Guía para la defensa: cada línea de la rúbrica (*Evaluación proyecto final web - AppCenar*) con la pantalla, ruta o archivo que la cumple.
Las reglas de negocio están una sola vez en `src/services/`; la web (`src/controllers/web`) y la API (`src/controllers/api`) las reutilizan.
`npm run test:smoke` comprueba de forma automática 176 de estos puntos (API y web).

## Requerimientos técnicos

| Requisito | Dónde |
|---|---|
| Base de datos para la persistencia | MongoDB + Mongoose: `src/models/*`, conexión en `src/config/db.js` |
| Node.js con Express | Express 5: `src/app.js`, `src/server.js` |
| Patrón MVC | Modelos `src/models`, vistas `views/` (Handlebars), controladores `src/controllers/{web,api}`, rutas `src/routes` |
| Bootstrap | Bootstrap 5 e iconos por CDN en `views/layouts/layout.hbs` |
| Handlebars con `layout.hbs` | `src/app.js` (`defaultLayout: 'layout'`); todas las vistas usan `views/layouts/layout.hbs` |
| dotenv + cross-env, entornos development y qa con BD distintas | `src/config/env.js` (`DB_URI_DEVELOPMENT` / `DB_URI_QA`), scripts `dev` y `qa` en `package.json` |
| Nodemailer | `src/config/mailer.js`, plantillas en `src/utils/mailTemplates.js` |
| Multer | `src/config/upload.js` (tipo y tamaño validados) |
| express-validator como middleware | `src/validators/*`, middleware `src/middlewares/validate.js` (`webValidate` / `apiValidate`) |
| Control de acceso por sesión en cada solicitud | `src/middlewares/webAuth.js`: `loadSessionUser` revisa en cada request que el usuario exista y esté activo; `requireAuth` y `requireRole` protegen cada sección aunque se conozca la URL |

## Login y registro (web)

| Requisito | Dónde |
|---|---|
| Pantalla inicial de login | `GET /` y `GET /login` → `views/auth/login.hbs` |
| Redirigir al home si ya hay sesión | `redirectIfAuthenticated` en `src/routes/web/index.js` |
| Formulario: correo o usuario + contraseña | `views/auth/login.hbs`; `authService.login` acepta las dos opciones |
| Campos requeridos | `loginRules` (`src/validators/authValidators.js`) |
| Credenciales incorrectas / cuenta inactiva | Mensajes de `authService.login` mostrados en el formulario |
| Registro como cliente o delivery | `/register` (select de rol, foto, contraseña y confirmación); se crea inactivo y se envía el correo de activación |
| Registro como comercio | `/register-commerce` (select de tipos de comercio y logo) |
| Restablecer contraseña | `/forgot-password` → correo con `/reset-password/:token`; el token se borra al usarlo |
| Activación por correo | `/activate/:token`; el token se borra al usarlo |
| Usuario y correo únicos | `userService.assertUniqueUser` (incluye índice único de `userName` sin distinguir mayúsculas) |

## Cliente (web)

| Requisito | Dónde |
|---|---|
| Home con menú y tipos de comercio (icono y nombre) | `/client` → `views/client/home.hbs`; el menú está en `views/partials/navbar.hbs` |
| Comercios del tipo seleccionado | `/client/commerces?type=:id` |
| Buscador por nombre | Formulario `search` en `views/client/commerces.hbs` |
| Cantidad de comercios del tipo | Texto "Hay N comercio(s)…" |
| Marcar favoritos | Corazón → `POST /client/favorites/:id/toggle` |
| Ir al catálogo al seleccionar un comercio | `/client/commerces/:id/catalog` |
| Productos por categoría (nombre, imagen, descripción, precio, agregar) | `views/client/catalog.hbs` + `catalogService.getCatalog` |
| Tarjeta "Mi pedido": quitar, subtotal y continuar; solo uno de cada producto | Carrito en sesión (`src/services/cartService.js`); el botón Agregar desaparece si el producto ya está en el pedido |
| Seleccionar dirección antes de pedir | `/client/checkout`: si no hay direcciones no se puede pedir; "Pedir" se habilita al elegir una (`public/js/site.js`) |
| ITBIS y total | `orderService.calculateTotals` con el ITBIS vigente de `Configuration` |
| Crear el pedido Pending y volver al home | `POST /client/checkout` → `orderService.createOrder` → redirección a `/client` |
| Mi perfil (todos requeridos menos la foto) | `/client/profile` → `views/shared/profile.hbs` |
| Mis pedidos y su detalle | `/client/orders`, `/client/orders/:id` (logo, estado, comercio, total, cantidad de productos, fecha y hora) |
| Mis direcciones: listar, crear, editar y eliminar (con confirmación), todos los campos requeridos | `/client/addresses` + `addressRules`; la confirmación está en `views/shared/confirm.hbs` |
| Mis favoritos: listar y remover; el logo lleva al catálogo | `/client/favorites` |

## Comercio (web)

| Requisito | Dónde |
|---|---|
| Pedidos del más reciente al más antiguo, con filtro por estado | `/commerce` (`?status=`) |
| Detalle y asignar delivery si está pendiente; mensaje si no hay delivery | `/commerce/orders/:id`, `POST …/assign-delivery` |
| Perfil (todos requeridos menos el logo) | `/commerce/profile` |
| Categorías: listar (con cantidad de productos), crear, editar y eliminar con confirmación; todos requeridos | `/commerce/categories*` + `categoryRules` |
| Productos: listar, crear, editar (muestra la imagen actual) y eliminar con confirmación; la foto es opcional al editar | `/commerce/products*` + `createProductRules` / `updateProductRules` |

## Delivery (web)

| Requisito | Dónde |
|---|---|
| Pedidos asignados | `/delivery` |
| Detalle con dirección mientras está en proceso, botón "Completar pedido"; la dirección se oculta al completarlo | `/delivery/orders/:id` (`orderService.getDeliveryOrder` omite la dirección) |
| Perfil (todos requeridos menos la foto) | `/delivery/profile` |

## Administrador (web)

| Requisito | Dónde |
|---|---|
| Dashboard: pedidos totales y del día; comercios, clientes y deliveries activos/inactivos; productos | `/admin` → `dashboardService.getDashboardMetrics` |
| Listado de clientes (cantidad de pedidos), de deliveries (pedidos entregados) y de comercios (logo, pedidos, horario), con Activar/Inactivar según el estado | `/admin/clients`, `/admin/deliveries`, `/admin/commerces` |
| Configuración: ver y editar el ITBIS | `/admin/configuration`, `/admin/configuration/edit` |
| Administradores: listar, crear y editar (todos requeridos), confirmar activar/inactivar | `/admin/admins*`; el modal de confirmación está en `views/admin/admins.hbs`. El admin logueado y el admin por defecto no se pueden editar ni inactivar |
| Tipos de comercio: listar (cantidad de comercios), crear, editar (icono opcional) y eliminar con el mensaje de cascada | `/admin/commerce-types*`; `commerceTypeService.deleteCommerceType` hace el borrado en cascada |

## API (ApiCenar) — `/api`, documentada en `/api-docs`

| Módulo | Endpoints y reglas |
|---|---|
| Auth | `POST /api/auth/login` (userName o email → `token`, `expiresAt`, `user`; 401 si está inactivo), `register-client`, `register-delivery` (`isAvailable: true`), `register-commerce` (usuario + perfil de comercio en una transacción), `confirm-email`, `forgot-password`, `reset-password`. Unicidad global → 409; `confirmPassword` validado; tokens de un solo uso |
| Account | `GET /api/account/me` (Commerce → `commerce`, Delivery → `isAvailable`), `PATCH /api/account/me` (multipart; los campos dependen del rol) |
| Catálogo (Client) | `GET /api/commerce-types`, `GET /api/commerce?commerceTypeId&search` (incluye `isFavorite`), `GET /api/commerce/:id/catalog` (solo productos activos de comercios activos) |
| Orders Client | `POST /api/orders` (≥1 item, quantity > 0, mismo comercio → 400, dirección propia, subtotal/ITBIS/total, Pending), `GET /api/orders/my-orders[/:id]` |
| Orders Commerce | `GET /api/orders/commerce[/:id]` (desc, `canAssignDelivery`), `PATCH /api/orders/:id/assign-delivery` (dueño → 403, Pending → 400, sin delivery → 409; asignación atómica y delivery ocupado) |
| Orders Delivery | `GET /api/orders/delivery[/:id]` (dirección solo si InProgress), `PATCH /api/orders/:id/complete` (solo el asignado e InProgress; libera al delivery) |
| Addresses | CRUD `/api/addresses`; las direcciones ajenas → 404 |
| Favorites | `GET/POST /api/favorites`, `DELETE /api/favorites/:commerceId` (comercio existente y activo, sin duplicados → 409) |
| Categories | CRUD `/api/categories` (`productCount`, solo el dueño) |
| Products | CRUD `/api/products` (todo requerido al crear, imagen opcional al editar, `categoryId` propio) |
| Admin | `GET /api/admin/dashboard`, `/api/admin/users/{clients,deliveries,commerces,admins}`, `POST`/`PUT` admins, `PATCH /api/admin/users/:id/status` (propio usuario o admin por defecto → 403) |
| Configurations | `GET /api/configurations`, `GET`/`PUT /api/configurations/:key` (ITBIS garantizado; valor validado según tipo y rango) |
| Commerce Types | CRUD `/api/admin/commerce-types` (multipart con icono; hard delete en cascada en una transacción). Las lecturas (`GET` listado y por id) las pueden usar Admin y Client, como indica el documento |
| Seguridad | JWT Bearer (`src/middlewares/apiAuth.js`): sin token o inválido → 401; rol no permitido → 403. Roles y admin por defecto sembrados en `src/seeders/baseSeeder.js` |
| Convenciones | Rutas y propiedades en inglés; todos los listados aceptan `page`, `pageSize`, `search`, filtros, `sortBy` y `sortDirection` (`src/utils/listQuery.js`) |

## Decisiones donde los documentos difieren

1. **Direcciones.** La web y la API usan los mismos campos: `label` (nombre de la dirección) y una descripción desglosada en `street`, `sector`, `city` y `reference`, como pide la API. Todos son requeridos.
2. **Administrador.** El formulario web pide la cédula (AppCenar) y la API pide `phone` (ApiCenar); el modelo guarda ambos. En la web todos los campos son requeridos, también al editar (contraseña y confirmación incluidas), como dice AppCenar. En la API la contraseña es opcional al editar, porque ApiCenar no la exige.
3. **Registro de comercio en la web.** Además de los campos del documento se pide el nombre de usuario, porque el login acepta usuario o correo.
4. **Carrito web.** Vive en la sesión y admite un producto de cada tipo, como indica AppCenar; la API acepta `quantity`.
5. **Eliminar una categoría** borra también sus productos. Los pedidos no se afectan porque guardan una copia de cada producto.
