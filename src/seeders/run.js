// Uso: npm run seed:dev | seed:qa            -> roles, admin por defecto e ITBIS
//      npm run seed:demo:dev | seed:demo:qa  -> además, datos de demostración (idempotente)
import { connectDB, disconnectDB } from '../config/db.js';
import { runBaseSeeder } from './baseSeeder.js';
import { seedDemo } from './demoSeeder.js';

async function main() {
  await connectDB();
  await runBaseSeeder();
  console.log('[seed] Roles, admin por defecto e ITBIS listos.');
  if (process.argv.includes('--demo')) await seedDemo();
  await disconnectDB();
}

main().catch(async (err) => {
  console.error('[seed] Error:', err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
