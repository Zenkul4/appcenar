import mongoose from 'mongoose';
import { Address } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { parseListQuery, paginateFind } from '../utils/listQuery.js';
import { addressDto } from '../utils/serializers.js';

const FIELDS = ['label', 'street', 'sector', 'city', 'reference'];
const pick = (data) => Object.fromEntries(FIELDS.map((f) => [f, data[f]]));

export async function listAddresses(clientId, query) {
  const params = parseListQuery(query, {
    searchFields: FIELDS,
    filters: { city: { field: 'city' }, sector: { field: 'sector' } },
    sortFields: { label: 'label', city: 'city', createdAt: 'createdAt' },
    defaultSortBy: 'createdAt',
    defaultSortDirection: 'desc',
    defaultPageSize: 20,
  });
  return paginateFind(Address, { client: clientId }, params, { mapper: addressDto });
}

export async function listAllAddresses(clientId) {
  const items = await Address.find({ client: clientId }).sort({ createdAt: -1 }).lean();
  return items.map(addressDto);
}

/** Solo devuelve direcciones del cliente autenticado; las ajenas se tratan como inexistentes (404). */
async function findOwned(clientId, id) {
  if (!mongoose.isValidObjectId(id)) throw AppError.notFound('Dirección no encontrada');
  const address = await Address.findOne({ _id: id, client: clientId });
  if (!address) throw AppError.notFound('Dirección no encontrada');
  return address;
}

export async function getAddress(clientId, id) {
  return addressDto((await findOwned(clientId, id)).toObject());
}

export async function createAddress(clientId, data) {
  const address = await Address.create({ ...pick(data), client: clientId });
  return addressDto(address.toObject());
}

export async function updateAddress(clientId, id, data) {
  const address = await findOwned(clientId, id);
  Object.assign(address, pick(data));
  await address.save();
  return addressDto(address.toObject());
}

export async function deleteAddress(clientId, id) {
  const address = await findOwned(clientId, id);
  await address.deleteOne();
}
