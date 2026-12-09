// Datos de demostración (idempotente): tipos de comercio, comercios con catálogo, cliente con dirección y deliveries.
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { UPLOAD_ROOT } from '../config/upload.js';
import { User, Commerce, CommerceType, Category, Product, Address, ROLES } from '../models/index.js';
import { getRoleId } from '../utils/roles.js';

export const DEMO_PASSWORD = 'Demo123!';

/** Escribe una imagen SVG sencilla (color + texto) y devuelve su ruta pública. */
function svgImage(folder, fileName, label, color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
<rect width="200" height="200" rx="24" fill="${color}"/>
<text x="100" y="118" font-family="Arial, sans-serif" font-size="56" font-weight="bold" fill="#fff" text-anchor="middle">${label}</text>
</svg>`;
  fs.writeFileSync(path.join(UPLOAD_ROOT, folder, fileName), svg);
  return `/uploads/${folder}/${fileName}`;
}

async function ensureUser(roleName, data) {
  const existing = await User.findOne({ userName: data.userName }).collation({ locale: 'en', strength: 2 });
  if (existing) return existing;
  return User.create({
    ...data,
    password: await bcrypt.hash(DEMO_PASSWORD, 10),
    role: await getRoleId(roleName),
    isActive: true,
    isAvailable: true,
  });
}

export async function seedDemo() {
  const types = {};
  for (const [name, label, color, description] of [
    ['Restaurante', 'R', '#d9480f', 'Comida preparada'],
    ['Supermercado', 'S', '#2b8a3e', 'Víveres y productos del hogar'],
    ['Farmacia', 'F', '#1971c2', 'Medicamentos y cuidado personal'],
  ]) {
    types[name] =
      (await CommerceType.findOne({ name })) ||
      (await CommerceType.create({ name, description, icon: svgImage('icons', `demo-${label}.svg`, label, color) }));
  }

  const commerces = [
    {
      userName: 'pizzeria',
      email: 'pizzeria@demo.com',
      name: 'Pizzería Napoli',
      type: 'Restaurante',
      color: '#c92a2a',
      menu: {
        Pizzas: [
          ['Pizza Margarita', 'Salsa de tomate, mozzarella y albahaca', 450],
          ['Pizza Pepperoni', 'Mozzarella y pepperoni', 520],
        ],
        Bebidas: [['Refresco', 'Lata 355 ml', 75]],
      },
    },
    {
      userName: 'superfresh',
      email: 'superfresh@demo.com',
      name: 'Super Fresh',
      type: 'Supermercado',
      color: '#2f9e44',
      menu: {
        Frutas: [
          ['Guineos (mano)', 'Mano de guineos maduros', 90],
          ['Manzanas (lb)', 'Manzanas rojas por libra', 120],
        ],
      },
    },
  ];

  for (const c of commerces) {
    const user = await ensureUser(ROLES.COMMERCE, { userName: c.userName, email: c.email, phone: '8095550000' });
    let commerce = await Commerce.findOne({ user: user._id });
    if (!commerce) {
      commerce = await Commerce.create({
        user: user._id,
        name: c.name,
        description: `${c.name} (demo)`,
        logo: svgImage('logos', `demo-${c.userName}.svg`, c.name[0], c.color),
        openingTime: '08:00',
        closingTime: '22:00',
        commerceType: types[c.type]._id,
      });
      for (const [categoryName, products] of Object.entries(c.menu)) {
        const category = await Category.create({ commerce: commerce._id, name: categoryName, description: `${categoryName} de ${c.name}` });
        for (const [index, [name, description, price]] of products.entries()) {
          await Product.create({
            commerce: commerce._id,
            category: category._id,
            name,
            description,
            price,
            image: svgImage('products', `demo-${c.userName}-${categoryName}-${index}.svg`.toLowerCase(), name[0], c.color),
          });
        }
      }
    }
  }

  const client = await ensureUser(ROLES.CLIENT, {
    firstName: 'Ana',
    lastName: 'Cliente',
    userName: 'cliente',
    email: 'cliente@demo.com',
    phone: '8095551111',
  });
  if (!(await Address.exists({ client: client._id }))) {
    await Address.create({ client: client._id, label: 'Casa', street: 'Calle 1 #10', sector: 'Naco', city: 'Santo Domingo', reference: 'Frente al parque' });
  }
  for (const n of [1, 2]) {
    await ensureUser(ROLES.DELIVERY, {
      firstName: `Delivery${n}`,
      lastName: 'Demo',
      userName: `delivery${n}`,
      email: `delivery${n}@demo.com`,
      phone: `809555222${n}`,
    });
  }

  console.log(`[seed] Datos demo listos. Usuarios (contraseña ${DEMO_PASSWORD}): cliente, delivery1, delivery2, pizzeria, superfresh`);
}
