import mongoose from 'mongoose';
import { AppError } from './AppError.js';

export const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toBool = (value) => {
  const v = String(value).toLowerCase();
  if (v === 'true' || v === '1') return true;
  if (v === 'false' || v === '0') return false;
  return undefined;
};

/**
 * Convierte los query params estándar de un listado en opciones de consulta.
 *
 * @param {object} query  req.query
 * @param {object} options
 *   searchFields: campos (de la BD) donde aplica `search` con regex insensible a mayúsculas
 *   filters: { param: { field, type: 'string'|'bool'|'objectId'|'enum', values? } }
 *   sortFields: { nombreEnApi: 'campo.enBD' }
 */
export function parseListQuery(query = {}, options = {}) {
  const {
    searchFields = [],
    filters = {},
    sortFields = { createdAt: 'createdAt' },
    defaultSortBy = 'createdAt',
    defaultSortDirection = 'desc',
    defaultPageSize = 10,
    maxPageSize = 100,
  } = options;

  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(maxPageSize, Math.max(1, Number.parseInt(query.pageSize, 10) || defaultPageSize));

  const sortBy = Object.hasOwn(sortFields, query.sortBy) ? query.sortBy : defaultSortBy;
  const rawDirection = String(query.sortDirection || '').toLowerCase();
  const sortDirection = rawDirection === 'asc' || rawDirection === 'desc' ? rawDirection : defaultSortDirection;
  const dir = sortDirection === 'asc' ? 1 : -1;
  const sort = { [sortFields[sortBy] || sortBy]: dir, _id: dir };

  const match = {};
  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search && searchFields.length) {
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    match.$or = searchFields.map((field) => ({ [field]: regex }));
  }

  const appliedFilters = {};
  for (const [param, def] of Object.entries(filters)) {
    const raw = query[param];
    if (raw === undefined || raw === null || raw === '') continue;
    let value;
    switch (def.type) {
      case 'bool':
        value = toBool(raw);
        if (value === undefined) throw AppError.badRequest(`El filtro ${param} debe ser true o false`);
        break;
      case 'objectId':
        if (!mongoose.isValidObjectId(raw)) throw AppError.badRequest(`El filtro ${param} no es un id válido`);
        value = new mongoose.Types.ObjectId(String(raw));
        break;
      case 'enum':
        if (!def.values.includes(raw)) {
          throw AppError.badRequest(`El filtro ${param} debe ser uno de: ${def.values.join(', ')}`);
        }
        value = raw;
        break;
      default:
        value = { $regex: escapeRegex(raw), $options: 'i' };
    }
    match[def.field || param] = value;
    appliedFilters[param] = raw;
  }

  return { page, pageSize, skip: (page - 1) * pageSize, sortBy, sortDirection, sort, match, search, filters: appliedFilters };
}

export function buildPage(items, totalItems, params) {
  return {
    items,
    page: params.page,
    pageSize: params.pageSize,
    totalItems,
    totalPages: Math.max(1, Math.ceil(totalItems / params.pageSize)),
    sortBy: params.sortBy,
    sortDirection: params.sortDirection,
  };
}

/** Pagina un find() simple. */
export async function paginateFind(Model, filter, params, { populate, mapper = (x) => x } = {}) {
  const fullFilter = { ...filter, ...params.match };
  let q = Model.find(fullFilter).sort(params.sort).skip(params.skip).limit(params.pageSize).lean();
  if (populate) q = q.populate(populate);
  const [items, total] = await Promise.all([q, Model.countDocuments(fullFilter)]);
  return buildPage(items.map(mapper), total, params);
}

/**
 * Pagina una agregación: `pipeline` prepara los documentos (lookups, campos calculados),
 * luego se aplican el match de búsqueda/filtros, el orden y la página.
 */
export async function paginateAggregate(Model, pipeline, params, { mapper = (x) => x } = {}) {
  const [result] = await Model.aggregate([
    ...pipeline,
    { $match: params.match },
    {
      $facet: {
        items: [{ $sort: params.sort }, { $skip: params.skip }, { $limit: params.pageSize }],
        total: [{ $count: 'count' }],
      },
    },
  ]);
  const total = result?.total?.[0]?.count ?? 0;
  return buildPage((result?.items ?? []).map(mapper), total, params);
}
