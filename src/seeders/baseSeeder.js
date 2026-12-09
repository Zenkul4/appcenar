import bcrypt from 'bcryptjs';
import { Role, ROLES, User, Configuration, CONFIG_KEYS } from '../models/index.js';
import { env } from '../config/env.js';
import { loadRoles } from '../utils/roles.js';

/** Crea (si no existen) los roles, el admin por defecto y la configuración ITBIS. Es idempotente. */
export async function runBaseSeeder() {
  for (const name of Object.values(ROLES)) {
    await Role.updateOne({ name }, { $setOnInsert: { name, description: `Rol ${name}` } }, { upsert: true });
  }
  await loadRoles();
  const adminRole = await Role.findOne({ name: ROLES.ADMIN });

  const existingDefault = await User.findOne({ isDefaultAdmin: true });
  if (!existingDefault) {
    const a = env.defaultAdmin;
    const clash = await User.findOne({ $or: [{ email: a.email }, { userName: a.userName }] });
    if (clash) {
      // Si ya existe un usuario con esos datos lo convertimos en el admin por defecto
      clash.isDefaultAdmin = true;
      clash.isActive = true;
      clash.role = adminRole._id;
      await clash.save();
    } else {
      await User.create({
        firstName: a.firstName,
        lastName: a.lastName,
        userName: a.userName,
        email: a.email,
        password: await bcrypt.hash(a.password, 10),
        phone: a.phone,
        idCard: a.idCard,
        role: adminRole._id,
        isActive: true,
        isDefaultAdmin: true,
      });
      console.log(`[seed] Admin por defecto creado: ${a.userName} / ${a.email}`);
    }
  }

  await Configuration.updateOne(
    { key: CONFIG_KEYS.ITBIS },
    {
      $setOnInsert: {
        key: CONFIG_KEYS.ITBIS,
        value: '18',
        type: 'number',
        min: 0,
        max: 100,
        description: 'Porcentaje de ITBIS aplicado al subtotal de los pedidos',
      },
    },
    { upsert: true }
  );
}
