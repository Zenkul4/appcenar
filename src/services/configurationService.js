import { Configuration, CONFIG_KEYS } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { configurationDto } from '../utils/serializers.js';
import { parseListQuery, paginateFind } from '../utils/listQuery.js';

const DEFAULT_ITBIS = {
  key: CONFIG_KEYS.ITBIS,
  value: '18',
  type: 'number',
  min: 0,
  max: 100,
  description: 'Porcentaje de ITBIS aplicado al subtotal de los pedidos',
};

/** Garantiza que exista al menos la configuración ITBIS. */
export async function ensureDefaults() {
  await Configuration.updateOne({ key: CONFIG_KEYS.ITBIS }, { $setOnInsert: DEFAULT_ITBIS }, { upsert: true });
}

export async function listConfigurations(query) {
  await ensureDefaults();
  const params = parseListQuery(query, {
    searchFields: ['key', 'description'],
    filters: { type: { field: 'type', type: 'enum', values: ['number', 'string', 'boolean'] } },
    sortFields: { key: 'key', updatedAt: 'updatedAt' },
    defaultSortBy: 'key',
    defaultSortDirection: 'asc',
  });
  return paginateFind(Configuration, {}, params, { mapper: configurationDto });
}

export async function getConfiguration(key) {
  await ensureDefaults();
  const config = await Configuration.findOne({ key: String(key).toUpperCase() }).lean();
  if (!config) throw AppError.notFound(`La configuración "${key}" no existe`);
  return configurationDto(config);
}

/** Valida el valor según el tipo esperado de la configuración. */
function normalizeValue(config, value) {
  const raw = String(value ?? '').trim();
  if (raw === '') throw AppError.badRequest('El valor es requerido', [{ field: 'value', message: 'El valor es requerido' }]);
  if (config.type === 'number') {
    const n = Number(raw);
    if (!Number.isFinite(n)) {
      throw AppError.badRequest('El valor debe ser numérico', [{ field: 'value', message: 'El valor debe ser numérico' }]);
    }
    if ((config.min !== null && n < config.min) || (config.max !== null && n > config.max)) {
      const msg = `El valor debe estar entre ${config.min ?? '-∞'} y ${config.max ?? '∞'}`;
      throw AppError.badRequest(msg, [{ field: 'value', message: msg }]);
    }
    return String(n);
  }
  if (config.type === 'boolean') {
    if (!['true', 'false'].includes(raw.toLowerCase())) {
      throw AppError.badRequest('El valor debe ser true o false', [{ field: 'value', message: 'Debe ser true o false' }]);
    }
    return raw.toLowerCase();
  }
  return raw;
}

export async function updateConfiguration(key, { key: bodyKey, value }) {
  await ensureDefaults();
  const upperKey = String(key).toUpperCase();
  if (bodyKey !== undefined && String(bodyKey).toUpperCase() !== upperKey) {
    throw AppError.badRequest('La key del cuerpo no coincide con la de la ruta', [
      { field: 'key', message: 'Debe coincidir con la key de la ruta' },
    ]);
  }
  const config = await Configuration.findOne({ key: upperKey });
  if (!config) throw AppError.notFound(`La configuración "${key}" no existe`);
  config.value = normalizeValue(config, value);
  await config.save();
  return configurationDto(config.toObject());
}

/** ITBIS vigente (porcentaje) usado en el cálculo de los pedidos. */
export async function getCurrentItbis() {
  await ensureDefaults();
  const config = await Configuration.findOne({ key: CONFIG_KEYS.ITBIS }).lean();
  const n = Number(config?.value);
  return Number.isFinite(n) ? n : Number(DEFAULT_ITBIS.value);
}
