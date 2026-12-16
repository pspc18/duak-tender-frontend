/**
 * Indian Standard Time (IST) Date & Time Utilities
 * Timezone: Asia/Kolkata (UTC +05:30)
 */

/**
 * Parses any date value (MySQL DATETIME, ISO string, Date object, timestamp)
 * and safely ensures it is represented as a valid JavaScript Date.
 * Since the application and database operate in Indian Standard Time (IST):
 * Raw strings without timezone (e.g. 'YYYY-MM-DD HH:mm:ss') are treated as IST (+05:30).
 */
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }
  let str = String(value).trim();
  if (!str) return null;

  // If already formatted like '23-10-2026 11:15' (DD-MM-YYYY HH:mm)
  const ddmmyyyy = str.match(/^(\d{2})-(\d{2})-(\d{4})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (ddmmyyyy) {
    const [, d, mo, y, h = '00', mi = '00', s = '00'] = ddmmyyyy;
    const parsed = new Date(`${y}-${mo}-${d}T${h}:${mi}:${s}+05:30`);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  // If it has explicit timezone indicator (e.g. 'Z', '+05:30', '-04:00')
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  }

  // Format: 'YYYY-MM-DD HH:mm:ss' or 'YYYY-MM-DD HH:mm' or 'YYYY-MM-DDTHH:mm:ss'
  // Database stores Indian Standard Time (IST). Treat raw datetime strings as IST (+05:30):
  const normalized = str.replace(' ', 'T');
  const withTimezone = normalized.length === 16 ? `${normalized}:00+05:30` : normalized.length === 19 ? `${normalized}+05:30` : normalized;
  const dIST = new Date(withTimezone);
  if (!isNaN(dIST.getTime())) return dIST;

  const fallback = new Date(str);
  return isNaN(fallback.getTime()) ? null : fallback;
}

/**
 * Format date in Indian format with 12-hour AM/PM:
 * e.g. "23 Oct 2026, 11:15 am"
 */
export function formatIndianDateTime(value, { includeSeconds = false } = {}) {
  const d = parseDate(value);
  if (!d) return String(value || '—');
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    hour12: true,
  });
}

/**
 * Format date only in Indian format:
 * e.g. "23 Oct 2026"
 */
export function formatIndianDate(value) {
  const d = parseDate(value);
  if (!d) return String(value || '—');
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format time only in Indian 12-hour format:
 * e.g. "11:15 am"
 */
export function formatIndianTime(value) {
  const d = parseDate(value);
  if (!d) return String(value || '—');
  return d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Convert timestamp from database into value for <input type="datetime-local" />:
 * Produces: "YYYY-MM-DDTHH:mm" in Indian Standard Time (IST)
 */
export function toDateTimeLocalInput(value) {
  const d = parseDate(value);
  if (!d) return '';
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(d);
  const getPart = (type) => parts.find((p) => p.type === type)?.value || '00';
  return `${getPart('year')}-${getPart('month')}-${getPart('day')}T${getPart('hour')}:${getPart('minute')}`;
}

/**
 * Convert value from <input type="datetime-local" /> ("YYYY-MM-DDTHH:mm")
 * into MySQL DATETIME string ("YYYY-MM-DD HH:mm:00") in Indian Standard Time (IST)
 * preserving the exact time the user selected without any timezone shift.
 */
export function formatForDateTimeStorage(localVal) {
  if (!localVal) return null;
  const str = String(localVal).trim();
  if (!str) return null;

  // Match YYYY-MM-DDTHH:mm or YYYY-MM-DD HH:mm
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (m) {
    const [, y, mo, d, h, mi, s = '00'] = m;
    return `${y}-${mo}-${d} ${h}:${mi}:${s}`;
  }

  const d = parseDate(str);
  if (!d) return null;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(d);
  const getPart = (type) => parts.find((p) => p.type === type)?.value || '00';
  return `${getPart('year')}-${getPart('month')}-${getPart('day')} ${getPart('hour')}:${getPart('minute')}:${getPart('second')}`;
}

// Keep backward compatibility
export const fromDateTimeLocalToUtcIso = formatForDateTimeStorage;
