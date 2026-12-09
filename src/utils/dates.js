export const APP_TIMEZONE = 'America/Santo_Domingo'; // UTC-4 todo el año (sin horario de verano)

/** Inicio del día actual en la zona horaria de República Dominicana. */
export function startOfToday(now = new Date()) {
  const ymd = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return new Date(`${ymd}T00:00:00-04:00`);
}

export function formatDateTime(date) {
  if (!date) return '';
  return new Intl.DateTimeFormat('es-DO', {
    timeZone: APP_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(date));
}
