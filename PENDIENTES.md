# Pendientes (los haces tú)

## 1. Guardar el proyecto en una carpeta tuya (urgente)
Ahora mismo el proyecto está en una carpeta temporal de la sesión de Claude: si borras la sesión, se borra. Muévelo a una carpeta permanente antes de seguir.

## 2. MongoDB Atlas (gratis, plan M0)
1. Crea una cuenta en <https://www.mongodb.com/cloud/atlas> y un cluster **M0 Free**. No pide tarjeta.
2. En *Database Access*, crea un usuario de base de datos con contraseña.
3. En *Network Access*, agrega tu IP (o `0.0.0.0/0` solo durante la presentación).
4. En *Connect → Drivers*, copia la cadena `mongodb+srv://...`.
5. En `.env`, pega esa cadena dos veces, cambiando solo el nombre de la base:
   - `DB_URI_DEVELOPMENT=mongodb+srv://usuario:clave@cluster0.xxxxx.mongodb.net/appcenar_dev?retryWrites=true&w=majority`
   - `DB_URI_QA=mongodb+srv://usuario:clave@cluster0.xxxxx.mongodb.net/appcenar_qa?retryWrites=true&w=majority`

   Si la contraseña tiene símbolos (`@ : / ? #`), codifícalos (por ejemplo, `@` se escribe `%40`) o usa una contraseña sin símbolos.

## 3. Gmail (correos de activación y de recuperación)
1. En tu cuenta de Google, activa la **Verificación en 2 pasos** (*Seguridad*).
2. Busca **Contraseñas de aplicaciones** y crea una llamada "AppCenar". Google te da 16 letras.
3. En `.env`:
   - `MAIL_USER=tucorreo@gmail.com`
   - `MAIL_PASS=` las 16 letras, sin espacios
   - `MAIL_FROM="AppCenar <tucorreo@gmail.com>"`
4. Haz una prueba: registra un usuario con un correo tuyo y revisa también la carpeta de spam.

Mientras `MAIL_USER` y `MAIL_PASS` estén vacíos, la app funciona igual y muestra los enlaces en la consola.

## 4. Admin por defecto
Antes del **primer** arranque contra Atlas, cambia en `.env` `DEFAULT_ADMIN_PASSWORD` (y, si quieres, `DEFAULT_ADMIN_EMAIL`). El admin se crea una sola vez: si lo cambias después, no se actualiza.

## 5. Primer arranque
```
npm run seed:demo:dev
npm run dev
```
Luego abre <http://localhost:3000>. Para demostrar el segundo entorno, ejecuta `npm run seed:demo:qa` y luego `npm run qa`: los datos quedan en otra base.

## 6. Prueba manual rápida (antes de presentar)
- `npm run test:smoke` debe terminar con 0 FAIL.
- Registro → correo → enlace de activación → login.
- "Olvidé mi contraseña" → correo → nueva contraseña.
- Swagger en <http://localhost:3000/api-docs>: login, botón **Authorize** y algunos endpoints.

## 7. Entrega
- Si lo subes a Git o lo comprimes, **no incluyas `.env`** (ya está en `.gitignore`) ni `node_modules`. Entrega `.env.example`.
- Pregunta al profesor cómo quiere recibir las credenciales para probar (cadena de Atlas o un `.env` aparte).

## 8. Defensa (preguntas del profesor)
- Revisa [REQUISITOS.md](REQUISITOS.md): cada punto de la rúbrica con su archivo.
- Ten claras las decisiones donde los documentos difieren (al final de REQUISITOS.md): los campos de las direcciones, cédula frente a teléfono del admin, el usuario en el registro de comercio y el carrito en sesión.
