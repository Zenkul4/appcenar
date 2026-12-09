import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { runBaseSeeder } from './seeders/baseSeeder.js';
import { restoreDemoImages } from './seeders/demoSeeder.js';
import { createApp } from './app.js';

async function main() {
  await connectDB();
  await runBaseSeeder();
  await restoreDemoImages();
  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[app] AppCenar (${env.nodeEnv}) en ${env.appUrl}`);
    console.log(`[app] ApiCenar en ${env.appUrl}/api  |  Swagger en ${env.appUrl}/api-docs`);
  });
}

main().catch((err) => {
  console.error('[app] No se pudo iniciar:', err.message);
  process.exit(1);
});
