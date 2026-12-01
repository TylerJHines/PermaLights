import { BUSINESS } from './config';

export const DAY_MS = 24 * 60 * 60 * 1000;

// "2026-12-01" in Des Moines time
export function dayKey(d) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(d));
}

export const addDays = (d, n) => new Date(new Date(d).getTime() + n * DAY_MS);

export function prettyDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleString('en-US', {
    timeZone: BUSINESS.timezone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
