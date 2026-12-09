// Helpers de Handlebars usados por las vistas.
import { formatDateTime } from './dates.js';

const STATUS_LABELS = { Pending: 'Pendiente', InProgress: 'En proceso', Completed: 'Completado' };
const STATUS_BADGES = { Pending: 'warning text-dark', InProgress: 'info text-dark', Completed: 'success' };

const moneyFormatter = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const helpers = {
  eq: (a, b) => String(a) === String(b),
  neq: (a, b) => String(a) !== String(b),
  and: (...args) => args.slice(0, -1).every(Boolean),
  or: (...args) => args.slice(0, -1).some(Boolean),
  not: (a) => !a,
  gt: (a, b) => Number(a) > Number(b),
  money: (n) => `RD$ ${moneyFormatter.format(Number(n) || 0)}`,
  date: (d) => formatDateTime(d),
  statusLabel: (s) => STATUS_LABELS[s] || s,
  statusBadge: (s) => STATUS_BADGES[s] || 'secondary',
  json: (v) => JSON.stringify(v),
  year: () => new Date().getFullYear(),
  /** Valor previo de un formulario: primero lo enviado (old), luego el valor del modelo. */
  val: (old, field, fallback) => {
    if (old && old[field] !== undefined) return old[field];
    return typeof fallback === 'object' && fallback !== null ? '' : (fallback ?? '');
  },
  isInvalid: (errors, field) => (errors && errors[field] ? 'is-invalid' : ''),
  fieldError: (errors, field) => (errors && errors[field] ? errors[field] : ''),
  selected: (a, b) => (String(a) === String(b) ? 'selected' : ''),
  checked: (v) => (v === true || v === 'true' || v === 'on' ? 'checked' : ''),
  /** Construye los enlaces de paginación conservando los demás query params. */
  pagination: (pageData, query) => {
    if (!pageData || pageData.totalPages <= 1) return [];
    const pages = [];
    for (let p = 1; p <= pageData.totalPages; p += 1) {
      const params = new URLSearchParams({ ...(query || {}), page: String(p) });
      pages.push({ number: p, active: p === pageData.page, url: `?${params.toString()}` });
    }
    return pages;
  },
};
