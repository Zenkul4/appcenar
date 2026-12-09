// Levanta AppCenar con un MongoDB temporal en memoria y datos demo (no necesita Atlas).
// Uso: npm run demo   — los datos se pierden al detener el proceso.
import path from 'node:path';
import os from 'node:os';

// Carpeta corta para el binario de MongoDB (en Windows una ruta de más de 260 caracteres impide ejecutarlo)
process.env.MONGOMS_DOWNLOAD_DIR ??= path.join(os.homedir(), '.cache', 'mongodb-binaries');
const { MongoMemoryReplSet } = await import('mongodb-memory-server');
const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
process.env.DB_URI = replSet.getUri('appcenar_demo');

const { env } = await import('../src/config/env.js');
const { connectDB } = await import('../src/config/db.js');
const { runBaseSeeder } = await import('../src/seeders/baseSeeder.js');
const { seedDemo } = await import('../src/seeders/demoSeeder.js');
const { createApp } = await import('../src/app.js');

await connectDB();
await runBaseSeeder();
await seedDemo();
createApp().listen(env.port, () => {
  console.log(`[demo] AppCenar en ${env.appUrl}  (admin: ${env.defaultAdmin.userName})`);
  console.log('[demo] Ctrl+C para detener. Los datos están en memoria y se pierden al salir.');
});

const stop = async () => {
  await replSet.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
