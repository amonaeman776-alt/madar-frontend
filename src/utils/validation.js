export const TENT_NUMBER_REGEX = /^[A-Za-z0-9\u0621-\u064A-]{1,12}$/;
export const MAX_TENT_NUMBER_LENGTH = 12;
export const MAX_ALERT_SUMMARY_LENGTH = 400;
export const MAX_PRIORITY_COUNT = 20;

export const ALLOWED_REPORT_TYPES = ['flooded', 'damaged', 'needs_help'];
export const ALLOWED_SEVERITIES = ['normal', 'warning', 'urgent'];
export const ALLOWED_RAIN_LEVELS = ['none', 'light', 'heavy'];
export const ALLOWED_WIND_LEVELS = ['none', 'moderate', 'strong'];
export const ALLOWED_CHECKIN_STATUSES = ['not_checked', 'checked_safe', 'needs_help'];

const REPORT_TYPE_SET = new Set(ALLOWED_REPORT_TYPES);

export function normalizeTentNumber(value) {
  return String(value ?? '').trim().toUpperCase();
}

export function validateTentNumber(value) {
  const normalized = normalizeTentNumber(value);

  if (!normalized) {
    return {
      valid: false,
      normalized,
      error: 'أدخل رقم الخيمة.',
    };
  }

  if (/\s/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'أدخل رقم الخيمة فقط بدون مسافات أو أسماء.',
    };
  }

  if (normalized.length > MAX_TENT_NUMBER_LENGTH) {
    return {
      valid: false,
      normalized,
      error: `رقم الخيمة يجب ألا يتجاوز ${MAX_TENT_NUMBER_LENGTH} حرفاً أو رقماً.`,
    };
  }

  if (!TENT_NUMBER_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'استخدم أرقاماً أو حروفاً عربية/إنجليزية أو الشرطة (-) فقط.',
    };
  }

  return { valid: true, normalized, error: null };
}

export function validateAlertSummary(value) {
  if (value === null || value === undefined || value === '') {
    return { valid: true, value: null, error: null };
  }

  const trimmed = String(value).trim();
  if (trimmed.length > MAX_ALERT_SUMMARY_LENGTH) {
    return {
      valid: false,
      value: trimmed,
      error: `الملخص يجب ألا يتجاوز ${MAX_ALERT_SUMMARY_LENGTH} حرفاً.`,
    };
  }

  return { valid: true, value: trimmed || null, error: null };
}

export function validateReportInput(input = {}) {
  const errors = {};
  const tentResult = validateTentNumber(input.tent_number);
  if (!tentResult.valid) {
    errors.tent_number = tentResult.error;
  }

  if (!REPORT_TYPE_SET.has(input.type)) {
    errors.type = 'اختر نوع البلاغ.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      tent_number: tentResult.normalized,
      type: input.type,
    },
  };
}

function normalizePriorityCount(flag, rawCount) {
  if (!flag) {
    return { enabled: false, count: 0, error: null };
  }

  const num = rawCount === undefined || rawCount === null || rawCount === '' ? 1 : Number(rawCount);
  if (!Number.isInteger(num) || num < 1 || num > MAX_PRIORITY_COUNT) {
    return {
      enabled: true,
      count: num,
      error: `العدد يجب أن يكون رقماً صحيحاً بين 1 و ${MAX_PRIORITY_COUNT}.`,
    };
  }

  return { enabled: true, count: num, error: null };
}

export function validatePriorityInput(input = {}) {
  const errors = {};
  const tentResult = validateTentNumber(input.tent_number);
  if (!tentResult.valid) {
    errors.tent_number = tentResult.error;
  }

  const elderly = normalizePriorityCount(Boolean(input.has_elderly), input.elderly_count);
  const sick = normalizePriorityCount(Boolean(input.has_sick), input.sick_count);
  const children = normalizePriorityCount(Boolean(input.has_children), input.children_count);
  const disability = normalizePriorityCount(Boolean(input.has_disability), input.disability_count);

  if (elderly.error) errors.elderly_count = elderly.error;
  if (sick.error) errors.sick_count = sick.error;
  if (children.error) errors.children_count = children.error;
  if (disability.error) errors.disability_count = disability.error;

  if (!elderly.enabled && !sick.enabled && !children.enabled && !disability.enabled) {
    errors.flags = 'اختر فئة أولوية واحدة على الأقل.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      tent_number: tentResult.normalized,
      has_elderly: elderly.enabled,
      elderly_count: elderly.count,
      has_sick: sick.enabled,
      sick_count: sick.count,
      has_children: children.enabled,
      children_count: children.count,
      has_disability: disability.enabled,
      disability_count: disability.count,
    },
  };
}
