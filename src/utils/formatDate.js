function pad2(n) {
  return String(n).padStart(2, '0');
}

function toValidDate(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

/**
 * Formats a date/time into compact ASCII "DD/MM HH:mm" (11 chars)
 * so SMS length stays predictable on all Android phones.
 */
export function formatAlertDateTime(value) {
  const date = toValidDate(value);
  if (!date) return '';
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function formatRelativeArabic(value, now = Date.now()) {
  const date = toValidDate(value);
  if (!date) return '';

  const diffSeconds = Math.floor((now - date.getTime()) / 1000);
  if (diffSeconds < 60) return 'الآن';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `منذ ${diffMinutes} د`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `منذ ${diffHours} س`;

  return formatAlertDateTime(date);
}
