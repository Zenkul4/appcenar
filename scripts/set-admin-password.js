// Mantenimiento: cambia la contraseña del admin por defecto en la base de datos.
// La app no permite modificar al admin por defecto (regla de negocio), por eso se hace con este script.
// Uso: define DEFAULT_ADMIN_PASSWORD en .env y ejecuta
//   npm run admin:password:dev  (o :qa)  -> la cambia directamente en la base de ese entorno
//   npm run admin:password:hash          -> solo imprime el cifrado bcrypt, para pegarlo a mano en Atlas (Data Explorer)
import 'dotenv/config';
import bcrypt from 'bcryptjs';

// Mismo cifrado que usa la app (authService.hashPassword)
const hashPassword = (plain) => bcrypt.hash(plain, 10);

const EXAMPLE_PASSWORD = 'P@ssw0rd!';
const hashOnly = process.argv.includes('--hash');

async function main() {
  const password = process.env.DEFAULT_ADMIN_PASSWORD;
  if (!password) throw new Error('Define DEFAULT_ADMIN_PASSWORD en el archivo .env');
  if (password === EXAMPLE_PASSWORD) {
    throw new Error('DEFAULT_ADMIN_PASSWORD sigue siendo la contraseña de ejemplo (pública en el repositorio). Usa otra.');
  }
  if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');

  if (hashOnly) {
    // No se conecta a ninguna base: el cifrado se pega a mano en el campo "password" del admin
    console.log(await hashPassword(password));
    return;
  }

  const { connectDB, disconnectDB } = await import('../src/config/db.js');
  const { User } = await import('../src/models/index.js');
  const { env } = await import('../src/config/env.js');
  await connectDB();
  const admin = await User.findOne({ isDefaultAdmin: true });
  if (!admin) throw new Error('No existe el admin por defecto. Ejecuta primero el seed o arranca la app.');
  admin.password = await hashPassword(password);
  await admin.save();
  console.log(`[admin] Contraseña actualizada para "${admin.userName}" en la base del entorno "${env.nodeEnv}".`);
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(`[admin] ${err.message}`);
  if (!hashOnly) {
    const { disconnectDB } = await import('../src/config/db.js');
    await disconnectDB().catch(() => {});
  }
  process.exit(1);
});
