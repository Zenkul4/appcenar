# AppCenar + ApiCenar

Proyecto final de ITLA: una plataforma de pedidos a comercios con cuatro roles (Cliente, Comercio, Delivery y Administrador).

- **AppCenar** es la aplicación web MVC con Handlebars y Bootstrap. Usa sesiones y se sirve en `/`.
- **ApiCenar** es la API REST con JWT Bearer. Se sirve en `/api` y su documentación Swagger está en `/api-docs`.

Las dos comparten modelos y reglas de negocio (`src/services`). El archivo [REQUISITOS.md](REQUISITOS.md) relaciona cada línea de la rúbrica con su implementación.

## Requisitos

- Node.js 20 o superior (probado con Node 24).
- Una base de datos MongoDB. Se recomienda **MongoDB Atlas M0**, que es gratis y no pide tarjeta; también sirve MongoDB Community local.
- Opcional: una cuenta de Gmail con **contraseña de aplicación** para enviar los correos.

## Puesta en marcha

1. Instale las dependencias:
   ```
   npm install
   ```
2. Configure el archivo `.env`. Ya existe uno con secretos aleatorios; solo falta completar:
   - `DB_URI_DEVELOPMENT` y `DB_URI_QA`. Use la cadena de conexión de Atlas (*Connect → Drivers*) dos veces, cambiando solo el nombre de la base, por ejemplo `.../appcenar_dev?...` y `.../appcenar_qa?...`. En Atlas, en *Network Access*, permita su IP.
   - `MAIL_USER` y `MAIL_PASS` con su Gmail y la contraseña de aplicación (*Cuenta de Google → Seguridad → Verificación en 2 pasos → Contraseñas de aplicaciones*). Si los deja vacíos, la app sigue funcionando y muestra en la consola el enlace de activación o de recuperación de cada correo.
3. Cree los datos base: roles, administrador por defecto e ITBIS = 18. Esto también se hace automáticamente al arrancar.
   ```
   npm run seed:dev
   ```
   Si quiere datos de ejemplo (tipos de comercio, dos comercios con productos, un cliente con dirección y dos deliveries; contraseña `Demo123!`), ejecute:
   ```
   npm run seed:demo:dev
   ```
4. Arranque la app:
   ```
   npm run dev
   ```
   Para usar la base de QA, ejecute `npm run qa` (y `npm run seed:qa` / `npm run seed:demo:qa` para sembrarla).

Abra <http://localhost:3000>. El administrador por defecto se toma de `DEFAULT_ADMIN_*` en `.env` (usuario `admin`). No se puede editar ni inactivar desde la app. Para cambiar su contraseña en una base que ya existe, ponga la nueva en `DEFAULT_ADMIN_PASSWORD` y ejecute `npm run admin:password:dev` (o `admin:password:qa`).

## Probar sin Atlas

```
npm run demo
```
Levanta la app con un MongoDB temporal en memoria y los datos demo. Los datos se pierden al cerrarla.

```
npm run test:smoke
```
Ejecuta la prueba automática con un MongoDB en memoria: recorre la API (401/403/409, pedidos, ITBIS, asignación, cascada, etc.) y renderiza las pantallas web de cada rol. No toca las bases de desarrollo ni de QA.

Estos dos comandos descargan una vez el binario oficial de MongoDB (unos 90 MB) en `~/.cache/mongodb-binaries`.

## Estructura

```
src/
  app.js, server.js
  config/        env (entornos), db (conexión y transacciones), mailer (Nodemailer), upload (Multer)
  models/        Role, User, Commerce, CommerceType, Category, Product, Address, Favorite, Order, Configuration
  services/      reglas de negocio (compartidas por la web y la API)
  controllers/   web/ (vistas) y api/ (JSON)
  routes/        web/ y api/
  middlewares/   autenticación por sesión, JWT, roles, validación, errores, flash
  validators/    reglas de express-validator
  docs/          especificación OpenAPI (Swagger)
  seeders/       datos base y datos demo
views/           layouts/layout.hbs, partials y una carpeta por rol
public/          css, js y uploads (las imágenes subidas)
scripts/         smoke-api.js (prueba) y demo-memory.js
```

## Seguridad de las dependencias

Todas las dependencias son los paquetes oficiales del registro de npm. Para verificarlo:

```
npm audit
npm audit signatures
```
El primero debe indicar 0 vulnerabilidades y el segundo, que todas las firmas del registro están verificadas.

`.env` y `public/uploads` están en `.gitignore`.
