import { useEffect, useMemo, useState } from 'react';
import ConfirmModal from '../components/ConfirmModal.jsx';
import Toast from '../components/Toast.jsx';
import { deleteAlert, listAlerts, saveAlert } from '../db/alertsRepo.js';
import {
  MAX_TIME_WINDOW_LENGTH,
  buildAlertMessages,
  buildSmsUrl,
  buildWhatsAppUrl,
} from '../services/messageBuilder.js';
import { formatAlertDateTime } from '../utils/formatDate.js';
import { MAX_ALERT_SUMMARY_LENGTH, validateAlertSummary } from '../utils/validation.js';

const SEVERITY_OPTIONS = [
  { value: 'normal', label: 'عادي' },
  { value: 'warning', label: 'تحذير' },
  { value: 'urgent', label: 'عاجل' },
];

const RAIN_OPTIONS = [
  { value: 'none', label: 'لا يوجد' },
  { value: 'light', label: 'خفيف' },
  { value: 'heavy', label: 'غزير' },
];

const WIND_OPTIONS = [
  { value: 'none', label: 'هادئة' },
  { value: 'moderate', label: 'متوسطة' },
  { value: 'strong', label: 'قوية' },
];

const SEVERITY_LABEL_MAP = Object.fromEntries(SEVERITY_OPTIONS.map((o) => [o.value, o.label]));
const RAIN_LABEL_MAP = Object.fromEntries(RAIN_OPTIONS.map((o) => [o.value, o.label]));
const WIND_LABEL_MAP = Object.fromEntries(WIND_OPTIONS.map((o) => [o.value, o.label]));

function toDateTimeLocalValue(dateInput) {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(date.getTime())) return toDateTimeLocalValue(new Date());
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function createEmptyForm() {
  return {
    id: null,
    severity: 'warning',
    rain_level: 'light',
    wind_level: 'moderate',
    alert_datetime: toDateTimeLocalValue(new Date()),
    time_window: '',
    summary_ar: '',
  };
}

async function copyText(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand for older Android WebViews or non-HTTPS previews
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.insetBlockStart = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(createEmptyForm);
  const [previewTab, setPreviewTab] = useState('sms');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState({ message: '', tone: 'success' });

  useEffect(() => {
    let active = true;
    listAlerts()
      .then((items) => {
        if (active) setAlerts(items);
      })
      .catch(() => {
        if (active) setToast({ message: 'تعذر تحميل التنبيهات.', tone: 'danger' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const preview = useMemo(() => buildAlertMessages(form), [form]);

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
  }

  function updateField(field, value) {
    setError('');
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function refreshAlerts() {
    const items = await listAlerts();
    setAlerts(items);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const summaryCheck = validateAlertSummary(form.summary_ar);
    if (!summaryCheck.valid) {
      setError(summaryCheck.error);
      return;
    }

    const parsedDate = new Date(form.alert_datetime);
    const isoDateTime = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    setSaving(true);
    try {
      await saveAlert({
        id: form.id || undefined,
        severity: form.severity,
        rain_level: form.rain_level,
        wind_level: form.wind_level,
        alert_datetime: isoDateTime,
        time_window: form.time_window,
        summary_ar: summaryCheck.value,
      });
      await refreshAlerts();
      const wasEdit = Boolean(form.id);
      setForm(createEmptyForm());
      showToast(wasEdit ? 'تم تحديث التنبيه.' : 'تم حفظ التنبيه محلياً.');
    } catch {
      setError('حدث خطأ أثناء حفظ التنبيه. حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(alert) {
    setError('');
    setForm({
      id: alert.id,
      severity: alert.severity,
      rain_level: alert.rain_level,
      wind_level: alert.wind_level,
      alert_datetime: toDateTimeLocalValue(alert.alert_datetime),
      time_window: alert.time_window || '',
      summary_ar: alert.summary_ar || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCancelEdit() {
    setError('');
    setForm(createEmptyForm());
  }

  async function handleCopy(text, label) {
    const ok = await copyText(text);
    if (ok) {
      showToast(`تم نسخ ${label}.`);
    } else {
      showToast('تعذر النسخ. انسخ النص يدوياً.', 'danger');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteAlert(deleteTarget.id);
      if (form.id === deleteTarget.id) {
        setForm(createEmptyForm());
      }
      await refreshAlerts();
      showToast('تم حذف التنبيه.');
    } catch {
      showToast('تعذر حذف التنبيه.', 'danger');
    } finally {
      setDeleteTarget(null);
    }
  }

  return (
    <section className="page-stack">
      <header className="page-header">
        <h2 className="page-title">التنبيهات</h2>
        <p className="page-description">
          جهّز تنبيه مطر أو رياح يدوياً وانسخ رسالة واتساب أو SMS عربية جاهزة.
        </p>
      </header>

      <form className="card form-stack" onSubmit={handleSubmit}>
        <div className="row-between">
          <h3 className="card__title">{form.id ? 'تعديل التنبيه' : 'تنبيه جديد'}</h3>
          {form.id ? (
            <button type="button" className="link-btn" onClick={handleCancelEdit}>
              إلغاء التعديل
            </button>
          ) : null}
        </div>

        <fieldset className="field-group">
          <legend className="field-label">مستوى التنبيه</legend>
          <div className="chip-grid chip-grid--3">
            {SEVERITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={
                  form.severity === opt.value
                    ? `chip chip--active chip--${opt.value}`
                    : 'chip'
                }
                aria-pressed={form.severity === opt.value}
                onClick={() => updateField('severity', opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="field-group">
          <label className="field-label" htmlFor="alert-datetime">
            التاريخ والوقت (أُرسل)
          </label>
          <input
            id="alert-datetime"
            className="field-input"
            type="datetime-local"
            value={form.alert_datetime}
            onChange={(e) => updateField('alert_datetime', e.target.value)}
            required
          />
        </div>

        <fieldset className="field-group">
          <legend className="field-label">المطر</legend>
          <div className="chip-grid chip-grid--3">
            {RAIN_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={form.rain_level === opt.value ? 'chip chip--active' : 'chip'}
                aria-pressed={form.rain_level === opt.value}
                onClick={() => updateField('rain_level', opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="field-group">
          <legend className="field-label">الرياح</legend>
          <div className="chip-grid chip-grid--3">
            {WIND_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={form.wind_level === opt.value ? 'chip chip--active' : 'chip'}
                aria-pressed={form.wind_level === opt.value}
                onClick={() => updateField('wind_level', opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="field-group">
          <label className="field-label" htmlFor="alert-time-window">
            الفترة المتوقعة (اختياري — تظهر في واتساب)
          </label>
          <input
            id="alert-time-window"
            className="field-input"
            type="text"
            maxLength={MAX_TIME_WINDOW_LENGTH}
            placeholder="مثال: من 6 مساءً حتى الفجر"
            value={form.time_window}
            onChange={(e) => updateField('time_window', e.target.value)}
          />
        </div>

        <div className="field-group">
          <div className="row-between">
            <label className="field-label" htmlFor="alert-summary">
              تفاصيل إضافية (اختياري — واتساب)
            </label>
            <span className="char-counter">
              {form.summary_ar.length}/{MAX_ALERT_SUMMARY_LENGTH}
            </span>
          </div>
          <textarea
            id="alert-summary"
            className="field-input field-textarea"
            rows={3}
            maxLength={MAX_ALERT_SUMMARY_LENGTH}
            placeholder="الصق نشرة قصيرة من مصدر موثوق..."
            value={form.summary_ar}
            onChange={(e) => updateField('summary_ar', e.target.value)}
          />
          <p className="field-hint">لا تكتب أسماء أو أرقام هواتف أو بيانات شخصية.</p>
        </div>

        <div className="preview-panel">
          <div className="preview-tabs" role="tablist" aria-label="معاينة الرسالة">
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === 'sms'}
              className={
                previewTab === 'sms'
                  ? 'preview-tab preview-tab--active'
                  : 'preview-tab'
              }
              onClick={() => setPreviewTab('sms')}
            >
              <span>SMS قصير</span>
              <span
                className={
                  preview.smsFits
                    ? 'counter-pill counter-pill--ok'
                    : 'counter-pill counter-pill--bad'
                }
              >
                {preview.smsLength}/{preview.smsMaxLength}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === 'whatsapp'}
              className={
                previewTab === 'whatsapp'
                  ? 'preview-tab preview-tab--active'
                  : 'preview-tab'
              }
              onClick={() => setPreviewTab('whatsapp')}
            >
              واتساب
            </button>
          </div>

          {previewTab === 'sms' ? (
            <div className="preview-body">
              <p className="preview-text">{preview.sms}</p>
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => handleCopy(preview.sms, 'رسالة SMS')}
                >
                  نسخ SMS
                </button>
                <a className="btn btn--outline" href={buildSmsUrl(preview.sms)}>
                  إرسال SMS
                </a>
              </div>
            </div>
          ) : (
            <div className="preview-body">
              <p className="preview-text preview-text--pre">{preview.whatsapp}</p>
              <div className="action-row">
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => handleCopy(preview.whatsapp, 'رسالة واتساب')}
                >
                  نسخ واتساب
                </button>
                <a
                  className="btn btn--outline"
                  href={buildWhatsAppUrl(preview.whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  فتح واتساب
                </a>
              </div>
            </div>
          )}
        </div>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <button type="submit" className="btn btn--primary btn--block" disabled={saving}>
          {saving ? 'جاري الحفظ...' : form.id ? 'حفظ التعديلات' : 'حفظ التنبيه'}
        </button>
      </form>

      <section className="page-stack" aria-labelledby="saved-alerts-heading">
        <div className="row-between">
          <h3 id="saved-alerts-heading" className="section-title">
            التنبيهات المحفوظة ({alerts.length})
          </h3>
        </div>

        {loading ? (
          <article className="card">
            <p className="card__body">جاري تحميل التنبيهات...</p>
          </article>
        ) : alerts.length === 0 ? (
          <article className="card">
            <p className="card__body">لا توجد تنبيهات محفوظة بعد.</p>
          </article>
        ) : (
          alerts.map((alert) => {
            const messages = buildAlertMessages(alert);
            return (
              <article key={alert.id} className="card alert-card">
                <div className="row-between">
                  <span className={`badge badge--${alert.severity}`}>
                    {SEVERITY_LABEL_MAP[alert.severity] || alert.severity}
                  </span>
                  <span className="meta-text">
                    أُرسل: {formatAlertDateTime(alert.alert_datetime)}
                  </span>
                </div>

                {alert.time_window ? (
                  <p className="card__body">الفترة المتوقعة: {alert.time_window}</p>
                ) : null}

                <p className="card__body">
                  المطر: {RAIN_LABEL_MAP[alert.rain_level] || alert.rain_level} · الرياح:{' '}
                  {WIND_LABEL_MAP[alert.wind_level] || alert.wind_level}
                </p>

                {alert.summary_ar ? <p className="alert-summary">{alert.summary_ar}</p> : null}

                <div className="action-grid">
                  <button
                    type="button"
                    className="btn btn--secondary btn--compact"
                    onClick={() => handleCopy(messages.sms, 'رسالة SMS')}
                  >
                    نسخ SMS
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--compact"
                    onClick={() => handleCopy(messages.whatsapp, 'رسالة واتساب')}
                  >
                    نسخ واتساب
                  </button>
                  <button
                    type="button"
                    className="btn btn--outline btn--compact"
                    onClick={() => handleEdit(alert)}
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    className="btn btn--danger-outline btn--compact"
                    onClick={() => setDeleteTarget(alert)}
                  >
                    حذف
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف التنبيه؟"
        description="سيتم حذف هذا التنبيه نهائياً من الجهاز."
        confirmLabel="حذف"
        cancelLabel="إلغاء"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <Toast
        message={toast.message}
        tone={toast.tone}
        onClose={() => setToast((prev) => ({ ...prev, message: '' }))}
      />
    </section>
  );
}
