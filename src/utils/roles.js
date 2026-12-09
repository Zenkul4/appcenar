import { Role } from '../models/index.js';

// Caché de roles (nombre <-> id). Se carga tras el seeder.
const byName = new Map();
const byId = new Map();

export async function loadRoles() {
  byName.clear();
  byId.clear();
  const roles = await Role.find().lean();
  for (const r of roles) {
    byName.set(r.name, r._id);
    byId.set(String(r._id), r.name);
  }
}

export async function getRoleId(name) {
  if (!byName.has(name)) await loadRoles();
  const id = byName.get(name);
  if (!id) throw new Error(`El rol "${name}" no existe. Ejecute el seeder.`);
  return id;
}

export async function getRoleName(id) {
  if (!id) return null;
  const key = String(id?._id ?? id);
  if (!byId.has(key)) await loadRoles();
  return byId.get(key) ?? null;
}
