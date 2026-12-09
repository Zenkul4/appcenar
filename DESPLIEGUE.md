# Despliegue en Railway

La entrega pide tres cosas: el enlace del deployment en Railway, el código fuente y los datos del administrador.

## Antes de empezar: el correo
Railway bloquea el envío por SMTP (puertos 465 y 587) en los planes Trial, Free y Hobby. Por eso, en Railway el correo sale por la **API HTTPS de Brevo** (gratis, 300 correos al día) y se sigue enviando con Nodemailer. En tu computadora se sigue usando Gmail.

1. Crea una cuenta gratis en <https://www.brevo.com>. No pide tarjeta.
2. Ve a **Senders, Domains & Dedicated IPs → Senders** y agrega `tu.correo@gmail.com` como remitente. Confírmalo con el correo que te llega.
3. Ve a **SMTP & API → API Keys** y crea una clave. Guárdala: es el valor de `BREVO_API_KEY`.

## 1. MongoDB Atlas
En **Network Access**, agrega `0.0.0.0/0` (*Allow access from anywhere*). Railway no tiene una IP fija.

## 2. Código en GitHub
Sube el repositorio a GitHub, sin `.env` (ya está en `.gitignore`). Ese repositorio es también el "código fuente" de la entrega.

## 3. Railway
1. Entra a <https://railway.com> con tu cuenta de GitHub.
2. Pulsa **New Project → Deploy from GitHub repo** y elige el repositorio.
3. En el servicio, abre **Variables → Raw Editor** y pega lo siguiente con tus valores. Son los mismos de tu `.env`, más `BREVO_API_KEY` y `MONGOMS_DISABLE_POSTINSTALL`:
   ```
   DB_URI_DEVELOPMENT=...
   DB_URI_QA=...
   SESSION_SECRET=...
   JWT_SECRET=...
   JWT_EXPIRES_IN=2h
   MAIL_FROM="AppCenar <tu.correo@gmail.com>"
   BREVO_API_KEY=...
   DEFAULT_ADMIN_USERNAME=admin
   DEFAULT_ADMIN_EMAIL=admin@appcenar.com
   DEFAULT_ADMIN_PASSWORD=...
   MONGOMS_DISABLE_POSTINSTALL=1
   ```
4. En **Settings → Networking**, pulsa **Generate Domain**. Copia la URL (`https://algo.up.railway.app`) y agrega la variable `APP_URL` con esa URL. Así los enlaces de los correos apuntan al sitio publicado.
5. **Imágenes:** haz clic derecho en el servicio, elige **Attach Volume** y pon como ruta `/app/public/uploads`. Sin el volumen, las fotos subidas se borran en cada redeploy.
6. Railway ejecuta `npm start`, que usa el entorno `development` (base `appcenar_dev`), y vuelve a desplegar cada vez que guardas variables.

## 4. Comprobar
- Abre la URL y entra como admin con la contraseña que pusiste con `npm run admin:password:dev` (el admin por defecto no se puede editar desde la app; ver README).
- Registra un usuario con un correo tuyo, del tipo `tu.correo+algo@gmail.com`, y confirma que llega el correo de activación (revisa spam).
- Abre `https://.../api-docs` para ver Swagger.

## Costo
- **Trial:** crédito único de **US$5** que vence a los **30 días**. No pide tarjeta. Esta app consume poco, así que alcanza para la revisión.
- **Después del trial:** el servicio se detiene hasta que pases al plan **Free** (US$1 de uso al mes; la app se duerme cuando no tiene visitas) o al **Hobby** (US$5 al mes).
- Brevo y Atlas M0 son gratis.
