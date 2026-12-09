// Datos de demostración (idempotente): tipos de comercio, comercios con catálogo, cliente con dirección y deliveries.
import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { UPLOAD_ROOT } from '../config/upload.js';
import { User, Commerce, CommerceType, Category, Product, Address, ROLES } from '../models/index.js';
import { getRoleId } from '../utils/roles.js';

export const DEMO_PASSWORD = 'Demo123!';

/** Escribe (solo si falta) una imagen SVG sencilla (color + texto) y devuelve su ruta pública. */
function svgImage(folder, fileName, label, color) {
  const file = path.join(UPLOAD_ROOT, folder, fileName);
  if (!fs.existsSync(file)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
<rect width="200" height="200" rx="24" fill="${color}"/>
<text x="100" y="118" font-family="Arial, sans-serif" font-size="56" font-weight="bold" fill="#fff" text-anchor="middle">${label}</text>
</svg>`;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, svg);
  }
  return `/uploads/${folder}/${fileName}`;
}

const DEMO_TYPES = [
  ['Restaurante', 'R', '#d9480f', 'Comida preparada'],
  ['Supermercado', 'S', '#2b8a3e', 'Víveres y productos del hogar'],
  ['Farmacia', 'F', '#1971c2', 'Medicamentos y cuidado personal'],
];

const DEMO_COMMERCES = [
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

const iconOf = ([, label, color]) => ['icons', `demo-${label}.svg`, label, color];
const logoOf = (c) => ['logos', `demo-${c.userName}.svg`, c.name[0], c.color];
const productImageOf = (c, categoryName, index, name) => [
  'products',
  `demo-${c.userName}-${categoryName}-${index}.svg`.toLowerCase(),
  name[0],
  c.color,
];

/**
 * Las imágenes demo se generan en disco. En un servidor nuevo (p. ej. Railway, con la base ya sembrada
 * desde otra máquina) los archivos no existen: se regeneran al arrancar si algún registro los usa.
 */
export async function restoreDemoImages() {
  const specs = [
    ...DEMO_TYPES.map(iconOf).map((s) => [CommerceType, 'icon', s]),
    ...DEMO_COMMERCES.map(logoOf).map((s) => [Commerce, 'logo', s]),
    ...DEMO_COMMERCES.flatMap((c) =>
      Object.entries(c.menu).flatMap(([categoryName, products]) =>
        products.map(([name], index) => [Product, 'image', productImageOf(c, categoryName, index, name)])
      )
    ),
  ];
  let restored = 0;
  for (const [Model, field, [folder, fileName, label, color]] of specs) {
    const publicPath = `/uploads/${folder}/${fileName}`;
    if (!fs.existsSync(path.join(UPLOAD_ROOT, folder, fileName)) && (await Model.exists({ [field]: publicPath }))) {
      svgImage(folder, fileName, label, color);
      restored += 1;
    }
  }
  if (restored) console.log(`[seed] ${restored} imágenes demo regeneradas`);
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
  for (const spec of DEMO_TYPES) {
    const [name, , , description] = spec;
    types[name] = (await CommerceType.findOne({ name })) || (await CommerceType.create({ name, description, icon: svgImage(...iconOf(spec)) }));
  }

  for (const c of DEMO_COMMERCES) {
    const user = await ensureUser(ROLES.COMMERCE, { userName: c.userName, email: c.email, phone: '8095550000' });
    let commerce = await Commerce.findOne({ user: user._id });
    if (!commerce) {
      commerce = await Commerce.create({
        user: user._id,
        name: c.name,
        description: `${c.name} (demo)`,
        logo: svgImage(...logoOf(c)),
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
            image: svgImage(...productImageOf(c, categoryName, index, name)),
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
