import { formatAlertDateTime } from '../utils/formatDate.js';
import { MAX_ALERT_SUMMARY_LENGTH } from '../utils/validation.js';

export const SMS_MAX_LENGTH = 70;
export const MAX_TIME_WINDOW_LENGTH = 80;

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;

const SEVERITY_LABELS = {
  normal: 'عادي',
  warning: 'تحذير',
  urgent: 'عاجل',
};

// No repeated nouns ("المطر: غزير" instead of "المطر: مطر غزير")
const RAIN_WHATSAPP_VALUES = {
  none: 'لا يوجد',
  light: 'خفيف',
  heavy: 'غزير',
};

const WIND_WHATSAPP_VALUES = {
  none: 'هادئة',
  moderate: 'متوسطة',
  strong: 'قوية',
};

// Compact rain/wind combinations for SMS (keep total <= 70 chars)
const RAIN_SMS_SHORT = {
  none: '',
  light: 'مطر خفيف',
  heavy: 'مطر',
};

const RAIN_SMS_FULL = {
  none: '',
  light: 'مطر خفيف',
  heavy: 'مطر غزير',
};

const WIND_SMS_LABELS = {
  none: '',
  moderate: 'رياح متوسطة',
  strong: 'رياح قوية',
};

const WIND_SMS_COMPACT = {
  none: '',
  moderate: 'رياح',
  strong: 'رياح قوية',
};

// Plural address, short scannable bullet instructions
const SEVERITY_BULLETS = {
  normal: [
    '- تابعوا التنبيهات القادمة',
    '- تفقّدوا جاهزية الخيام والحبال',
  ],
  warning: [
    '- ثبّتوا الخيام والأوتاد جيداً',
    '- أمّنوا الأغراض والملابس من البلل',
    '- أبعدوا التوصيلات الكهربائية عن الماء',
  ],
  urgent: [
    '- ثبّتوا الخيام فوراً',
    '- أبعدوا الكهرباء عن الماء وأمّنوا الأغراض',
    '- انتقلوا لمكان آمن عند وجود خطر',
  ],
};

const WHATSAPP_FOOTER = 'للطوارئ أبلغوا المنسق برقم الخيمة فقط.';

export function stripArabicDiacritics(text) {
  return String(text ?? '').replace(ARABIC_DIACRITICS_REGEX, '');
}

function resolveDateTimeString(value) {
  return formatAlertDateTime(value) || formatAlertDateTime(new Date());
}

function normalizeSeverity(value) {
  return Object.prototype.hasOwnProperty.call(SEVERITY_LABELS, value) ? value : 'normal';
}

function normalizeRain(value) {
  return Object.prototype.hasOwnProperty.call(RAIN_WHATSAPP_VALUES, value) ? value : 'none';
}

function normalizeWind(value) {
  return Object.prototype.hasOwnProperty.call(WIND_WHATSAPP_VALUES, value) ? value : 'none';
}

function joinWeather(rainText, windText) {
  const parts = [rainText, windText].filter(Boolean);
  return parts.length > 0 ? parts.join(' و') : 'طقس مستقر';
}

export function buildSmsMessage(alert = {}) {
  const severity = normalizeSeverity(alert.severity);
  const rain = normalizeRain(alert.rain_level);
  const wind = normalizeWind(alert.wind_level);
  const dateTime = resolveDateTimeString(alert.alert_datetime);

  const prefix = stripArabicDiacritics(`مدار ${dateTime}: `);
  const sevLabel = SEVERITY_LABELS[severity];

  // Try expressive phrasing first, falling back to tighter phrasing so SMS is always <= 70 chars
  const weatherPreferred = joinWeather(RAIN_SMS_SHORT[rain], WIND_SMS_LABELS[wind]);
  const weatherCompact = joinWeather(RAIN_SMS_SHORT[rain], WIND_SMS_COMPACT[wind]);
  const weatherFull = joinWeather(RAIN_SMS_FULL[rain], WIND_SMS_LABELS[wind]);

  const candidates =
    severity === 'normal'
      ? [
          `${sevLabel}، ${weatherFull}. تابعوا التنبيهات، للطوارئ برقم الخيمة`,
          `${sevLabel}، ${weatherPreferred}. للطوارئ أبلغوا برقم الخيمة`,
          `${sevLabel}، ${weatherCompact}. تابعوا التنبيهات`,
          `${sevLabel}، ${weatherCompact}`,
        ]
      : [
          `${sevLabel}، ${weatherPreferred}. ثبت خيمتك، للطوارئ بلغ برقمها`,
          `${sevLabel}، ${weatherCompact}. ثبت خيمتك، للطوارئ بلغ برقمها`,
          `${sevLabel}، ${weatherPreferred}. ثبت خيمتك، للطوارئ برقمها`,
          `${sevLabel}، ${weatherCompact}. ثبت خيمتك، رقمها فقط`,
          `${sevLabel}، ${weatherCompact}. ثبت خيمتك`,
          `${sevLabel}، ${weatherCompact}`,
        ];

  for (const rawBody of candidates) {
    const cleanBody = stripArabicDiacritics(rawBody).trim();
    const message = `${prefix}${cleanBody}`;
    if (message.length <= SMS_MAX_LENGTH) {
      return message;
    }
  }

  // Final guaranteed cap while keeping "مدار DD/MM HH:mm: " intact
  const available = Math.max(0, SMS_MAX_LENGTH - prefix.length);
  return `${prefix}${stripArabicDiacritics(`${sevLabel}، ${weatherCompact}`).slice(0, available).trim()}`;
}

export function buildWhatsAppMessage(alert = {}) {
  const severity = normalizeSeverity(alert.severity);
  const rain = normalizeRain(alert.rain_level);
  const wind = normalizeWind(alert.wind_level);
  const dateTime = resolveDateTimeString(alert.alert_datetime);

  const timeWindow =
    typeof alert.time_window === 'string'
      ? alert.time_window.trim().slice(0, MAX_TIME_WINDOW_LENGTH)
      : '';
  const summary =
    typeof alert.summary_ar === 'string'
      ? alert.summary_ar.trim().slice(0, MAX_ALERT_SUMMARY_LENGTH)
      : '';

  const lines = [
    `*تنبيه طقس من مدار (${SEVERITY_LABELS[severity]})*`,
    `أُرسل: ${dateTime}`,
  ];

  if (timeWindow) {
    lines.push(`الفترة المتوقعة: ${timeWindow}`);
  }

  lines.push(`المطر: ${RAIN_WHATSAPP_VALUES[rain]}`);
  lines.push(`الرياح: ${WIND_WHATSAPP_VALUES[wind]}`);

  if (summary) {
    lines.push(`التفاصيل: ${summary}`);
  }

  lines.push('');
  lines.push(...SEVERITY_BULLETS[severity]);
  lines.push('');
  lines.push(WHATSAPP_FOOTER);

  return lines.join('\n');
}

export function buildAlertMessages(alert = {}) {
  const dateTime = resolveDateTimeString(alert.alert_datetime);
  const normalizedAlert = {
    ...alert,
    alert_datetime: alert.alert_datetime || new Date().toISOString(),
  };
  const sms = buildSmsMessage(normalizedAlert);
  const whatsapp = buildWhatsAppMessage(normalizedAlert);

  return {
    dateTime,
    sms,
    smsLength: sms.length,
    smsMaxLength: SMS_MAX_LENGTH,
    smsFits: sms.length <= SMS_MAX_LENGTH,
    whatsapp,
  };
}

export function buildWhatsAppUrl(text) {
  return `https://wa.me/?text=${encodeURIComponent(String(text ?? ''))}`;
}

export function buildSmsUrl(text) {
  return `sms:?body=${encodeURIComponent(String(text ?? ''))}`;
}
