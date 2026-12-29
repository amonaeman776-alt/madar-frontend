import { useEffect, useMemo, useState } from 'react';
import ConfirmModal from '../components/ConfirmModal.jsx';
import Toast from '../components/Toast.jsx';
import {
  deleteReport,
  listReports,
  saveReport,
  setReportStatus,
} from '../db/reportsRepo.js';
import { formatAlertDateTime, formatRelativeArabic } from '../utils/formatDate.js';
import {
  MAX_TENT_NUMBER_LENGTH,
  normalizeTentNumber,
  validateReportInput,
} from '../utils/validation.js';

const TYPE_OPTIONS = [
  { value: 'flooded', label: 'غرق' },
  { value: 'damaged', label: 'تضرر' },
  { value: 'needs_help', label: 'يحتاج مساعدة' },
];

const STATUS_FILTERS = [
  { value: 'all', label: 'الكل' },
  { value: 'open', label: 'مفتوح' },
  { value: 'resolved', label: 'تم التعامل' },
];

const TYPE_LABEL_MAP = Object.fromEntries(TYPE_OPTIONS.map((o) => [o.value, o.label]));

export default function ReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const [tentNumber, setTentNumber] = useState('');
  const [reportType, setReportType] = useState('flooded');
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState({ message: '', tone: 'success' });

  useEffect(() => {
    let active = true;
    listReports()
      .then((items) => {
        if (active) setReports(items);
      })
      .catch(() => {
        if (active) setToast({ message: 'تعذر تحميل البلاغات.', tone: 'danger' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function showToast(message, tone = 'success') {
    setToast({ message, tone });
  }

  async function refreshReports() {
    const items = await listReports();
    setReports(items);
  }

  const counts = useMemo(() => {
    let open = 0;
    let resolved = 0;
    for (const item of reports) {
      if (item.status === 'resolved') resolved += 1;
      else open += 1;
    }
    return { all: reports.length, open, resolved };
  }, [reports]);

  const filteredReports = useMemo(() => {
    const query = normalizeTentNumber(searchQuery);
    return reports.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (query && !String(item.tent_number || '').includes(query)) return false;
      return true;
    });
  }, [reports, searchQuery, statusFilter, typeFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || statusFilter !== 'all' || typeFilter !== 'all';

  function resetFilters() {
    setSearchQuery('');
    setStatusFilter('all');
    setTypeFilter('all');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const validation = validateReportInput({
      tent_number: tentNumber,
      type: reportType,
    });

    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    setFormErrors({});
    setSaving(true);
    try {
      await saveReport({
        tent_number: validation.data.tent_number,
        type: validation.data.type,
        status: 'open',
      });
      await refreshReports();
      setTentNumber('');
      showToast(`تم حفظ بلاغ خيمة ${validation.data.tent_number}.`);
    } catch {
      setFormErrors({ form: 'تعذر حفظ البلاغ. حاول مرة أخرى.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(report) {
    const nextStatus = report.status === 'resolved' ? 'open' : 'resolved';
    try {
      await setReportStatus(report.id, nextStatus);
      await refreshReports();
      showToast(nextStatus === 'resolved' ? 'تم تحديد البلاغ كـ تم التعامل.' : 'تمت إعادة فتح البلاغ.');
    } catch {
      showToast('تعذر تحديث حالة البلاغ.', 'danger');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await deleteReport(deleteTarget.id);
      await refreshReports();
      showToast('تم حذف البلاغ.');
    } catch {
      showToast('تعذر حذف البلاغ.', 'danger');
    } finally {
      setDeleteTarget(null);
    }
  }

  return (
    <section className="page-stack">
      <header className="page-header">
        <h2 className="page-title">البلاغات</h2>
        <p className="page-description">
          تسجيل سريع برقم الخيمة ونوع الحالة فقط — بدون أسماء أو ملاحظات.
        </p>
      </header>

      <form className="card form-stack" onSubmit={handleSubmit} noValidate>
        <h3 className="card__title">بلاغ سريع جديد</h3>

        <div className="field-group">
          <label className="field-label" htmlFor="report-tent-number">
            رقم الخيمة
          </label>
          <input
            id="report-tent-number"
            className={formErrors.tent_number ? 'field-input field-input--error' : 'field-input'}
            type="text"
            inputMode="text"
            autoComplete="off"
            maxLength={MAX_TENT_NUMBER_LENGTH}
            placeholder="مثال: 42 أو A-12"
            value={tentNumber}
            aria-invalid={Boolean(formErrors.tent_number)}
            aria-describedby={formErrors.tent_number ? 'report-tent-error' : 'report-tent-hint'}
            onChange={(e) => {
              setTentNumber(e.target.value);
              if (formErrors.tent_number || formErrors.form) {
                setFormErrors((prev) => ({ ...prev, tent_number: undefined, form: undefined }));
              }
            }}
          />
          {formErrors.tent_number ? (
            <p id="report-tent-error" className="form-error" role="alert">
              {formErrors.tent_number}
            </p>
          ) : (
            <p id="report-tent-hint" className="field-hint">
              أرقام أو حروف بدون مسافات أو أسماء (بحد أقصى {MAX_TENT_NUMBER_LENGTH}).
            </p>
          )}
        </div>

        <fieldset className="field-group">
          <legend className="field-label">نوع البلاغ</legend>
          <div className="chip-grid chip-grid--3">
            {TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={
                  reportType === opt.value
                    ? `chip chip--wrap chip--active chip--report-${opt.value}`
                    : 'chip chip--wrap'
                }
                aria-pressed={reportType === opt.value}
                onClick={() => {
                  setReportType(opt.value);
                  if (formErrors.type) {
                    setFormErrors((prev) => ({ ...prev, type: undefined }));
                  }
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {formErrors.type ? (
            <p className="form-error" role="alert">
              {formErrors.type}
            </p>
          ) : null}
        </fieldset>

        {formErrors.form ? (
          <p className="form-error" role="alert">
            {formErrors.form}
          </p>
        ) : null}

        <button type="submit" className="btn btn--primary btn--block" disabled={saving}>
          {saving ? 'جاري الحفظ...' : 'حفظ البلاغ'}
        </button>
      </form>

      <section className="card form-stack" aria-label="البحث وتصفية البلاغات">
        <div className="search-field">
          <label className="visually-hidden" htmlFor="report-search">
            البحث برقم الخيمة
          </label>
          <input
            id="report-search"
            className="field-input search-field__input"
            type="search"
            inputMode="text"
            autoComplete="off"
            placeholder="البحث برقم الخيمة..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery ? (
            <button
              type="button"
              className="btn btn--outline search-field__clear"
              onClick={() => setSearchQuery('')}
              aria-label="مسح البحث"
            >
              مسح
            </button>
          ) : null}
        </div>

        <div className="chip-grid chip-grid--3" role="group" aria-label="تصفية حسب الحالة">
          {STATUS_FILTERS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={
                statusFilter === opt.value
                  ? 'chip chip--wrap chip--active'
                  : 'chip chip--wrap'
              }
              aria-pressed={statusFilter === opt.value}
              onClick={() => setStatusFilter(opt.value)}
            >
              {opt.label} ({counts[opt.value]})
            </button>
          ))}
        </div>

        <div className="chip-row" role="group" aria-label="تصفية حسب نوع البلاغ">
          <button
            type="button"
            className={typeFilter === 'all' ? 'chip chip--pill chip--active' : 'chip chip--pill'}
            aria-pressed={typeFilter === 'all'}
            onClick={() => setTypeFilter('all')}
          >
            كل الأنواع
          </button>
          {TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={
                typeFilter === opt.value
                  ? `chip chip--pill chip--active chip--report-${opt.value}`
                  : 'chip chip--pill'
              }
              aria-pressed={typeFilter === opt.value}
              onClick={() => setTypeFilter(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      <section className="page-stack" aria-labelledby="reports-list-heading">
        <div className="row-between">
          <h3 id="reports-list-heading" className="section-title">
            قائمة البلاغات ({filteredReports.length})
          </h3>
          {hasActiveFilters ? (
            <button type="button" className="link-btn" onClick={resetFilters}>
              إعادة التصفية
            </button>
          ) : null}
        </div>

        {loading ? (
          <article className="card">
            <p className="card__body">جاري تحميل البلاغات...</p>
          </article>
        ) : reports.length === 0 ? (
          <article className="card">
            <p className="card__body">لا توجد بلاغات مسجلة بعد.</p>
          </article>
        ) : filteredReports.length === 0 ? (
          <article className="card">
            <p className="card__body">لا توجد بلاغات مطابقة للبحث أو التصفية الحالية.</p>
          </article>
        ) : (
          filteredReports.map((report) => {
            const isResolved = report.status === 'resolved';
            return (
              <article
                key={report.id}
                className={isResolved ? 'card report-card report-card--resolved' : 'card report-card'}
              >
                <div className="row-between">
                  <strong className="tent-number">خيمة {report.tent_number}</strong>
                  <span className="meta-text" title={formatAlertDateTime(report.created_at)}>
                    {formatRelativeArabic(report.created_at)}
                  </span>
                </div>

                <div className="badge-row">
                  <span className={`badge badge--report-${report.type}`}>
                    {TYPE_LABEL_MAP[report.type] || report.type}
                  </span>
                  <span className={isResolved ? 'badge badge--resolved' : 'badge badge--open'}>
                    {isResolved ? 'تم التعامل' : 'مفتوح'}
                  </span>
                </div>

                <div className="action-row">
                  <button
                    type="button"
                    className={isResolved ? 'btn btn--outline' : 'btn btn--secondary'}
                    onClick={() => handleToggleStatus(report)}
                  >
                    {isResolved ? 'إعادة فتح' : 'تم التعامل'}
                  </button>
                  <button
                    type="button"
                    className="btn btn--danger-outline"
                    onClick={() => setDeleteTarget(report)}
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
        title={deleteTarget ? `حذف بلاغ خيمة ${deleteTarget.tent_number}؟` : 'حذف البلاغ؟'}
        description="سيتم حذف هذا البلاغ نهائياً من الجهاز."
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
