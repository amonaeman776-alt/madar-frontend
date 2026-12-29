import { useEffect, useMemo, useState } from 'react';
import ConfirmModal from '../components/ConfirmModal.jsx';
import Toast from '../components/Toast.jsx';
import { isPrivacyBannerDismissed, setPrivacyBannerDismissed } from '../db/metaRepo.js';
import {
  deletePriorityTent,
  getPriorityTentByNumber,
  listPriorityTents,
  resetAllCheckins,
  savePriorityTent,
  setCheckinStatus,
} from '../db/priorityRepo.js';
import { formatAlertDateTime, formatRelativeArabic } from '../utils/formatDate.js';
import {
  MAX_PRIORITY_COUNT,
  MAX_TENT_NUMBER_LENGTH,
  normalizeTentNumber,
  validatePriorityInput,
} from '../utils/validation.js';

const FLAG_DEFS = [
  { key: 'elderly', flagField: 'has_elderly', countField: 'elderly_count', label: 'كبار سن' },
  { key: 'sick', flagField: 'has_sick', countField: 'sick_count', label: 'مرضى' },
  { key: 'children', flagField: 'has_children', countField: 'children_count', label: 'أطفال' },
  {
    key: 'disability',
    flagField: 'has_disability',
    countField: 'disability_count',
    label: 'ذوو إعاقة',
  },
];

const CHECKIN_OPTIONS = [
  { value: 'not_checked', label: 'لم يُفحص', shortLabel: 'لم يُفحص' },
  { value: 'checked_safe', label: 'تم الفحص - آمن', shortLabel: 'آمن' },
  { value: 'needs_help', label: 'يحتاج مساعدة', shortLabel: 'يحتاج مساعدة' },
];

const CHECKIN_LABEL_MAP = Object.fromEntries(CHECKIN_OPTIONS.map((o) => [o.value, o.label]));

function createEmptyForm() {
  return {
    id: null,
    tent_number: '',
    has_elderly: false,
    elderly_count: 0,
    has_sick: false,
    sick_count: 0,
    has_children: false,
    children_count: 0,
    has_disability: false,
    disability_count: 0,
  };
}

export default function PriorityPage() {
  const [tents, setTents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bannerDismissed, setBannerDismissed] = useState(true);

  const [form, setForm] = useState(createEmptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [flagFilter, setFlagFilter] = useState('all');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [toast, setToast] = useState({ message: '', tone: 'success' });

  useEffect(() => {
    let active = true;
    Promise.all([listPriorityTents(), isPrivacyBannerDismissed()])
      .then(([items, dismissed]) => {
        if (active) {
          setTents(items);
          setBannerDismissed(dismissed);
        }
      })
      .catch(() => {
        if (active) setToast({ message: 'تعذر تحميل قائمة الأولوية.', tone: 'danger' });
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

  async function refreshTents() {
    const items = await listPriorityTents();
    setTents(items);
  }

  const counts = useMemo(() => {
    let not_checked = 0;
    let checked_safe = 0;
    let needs_help = 0;
    for (const item of tents) {
      if (item.checkin_status === 'checked_safe') checked_safe += 1;
      else if (item.checkin_status === 'needs_help') needs_help += 1;
      else not_checked += 1;
    }
    return { all: tents.length, not_checked, checked_safe, needs_help };
  }, [tents]);

  const filteredTents = useMemo(() => {
    const query = normalizeTentNumber(searchQuery);
    return tents.filter((item) => {
      if (statusFilter !== 'all' && item.checkin_status !== statusFilter) return false;
      if (flagFilter !== 'all') {
        const flagDef = FLAG_DEFS.find((f) => f.key === flagFilter);
        if (flagDef && !item[flagDef.flagField]) return false;
      }
      if (query && !String(item.tent_number || '').includes(query)) return false;
      return true;
    });
  }, [tents, searchQuery, statusFilter, flagFilter]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || statusFilter !== 'all' || flagFilter !== 'all';

  const canResetCheckins =
    tents.length > 0 && tents.some((t) => t.checkin_status !== 'not_checked');

  function resetFilters() {
    setSearchQuery('');
    setStatusFilter('all');
    setFlagFilter('all');
  }

  async function handleDismissBanner() {
    setBannerDismissed(true);
    try {
      await setPrivacyBannerDismissed(true);
    } catch {
      // Non-critical UI preference
    }
  }

  function toggleFlag(flagDef) {
    setFormErrors((prev) => ({ ...prev, flags: undefined, [flagDef.countField]: undefined }));
    setForm((prev) => {
      const nextEnabled = !prev[flagDef.flagField];
      return {
        ...prev,
        [flagDef.flagField]: nextEnabled,
        [flagDef.countField]: nextEnabled ? Math.max(1, prev[flagDef.countField] || 1) : 0,
      };
    });
  }

  function stepCount(flagDef, delta) {
    setFormErrors((prev) => ({ ...prev, [flagDef.countField]: undefined }));
    setForm((prev) => {
      if (!prev[flagDef.flagField]) return prev;
      const next = Math.min(
        MAX_PRIORITY_COUNT,
        Math.max(1, (Number(prev[flagDef.countField]) || 1) + delta)
      );
      return { ...prev, [flagDef.countField]: next };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const validation = validatePriorityInput(form);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    setFormErrors({});
    setSaving(true);
    try {
      const existingByNumber = await getPriorityTentByNumber(validation.data.tent_number);
      if (existingByNumber && existingByNumber.id !== form.id) {
        setFormErrors({
          tent_number: `خيمة ${validation.data.tent_number} مسجلة بالفعل — يمكنك تعديلها من القائمة.`,
        });
        return;
      }

      await savePriorityTent({
        id: form.id || undefined,
        ...validation.data,
      });
      await refreshTents();
      const wasEdit = Boolean(form.id);
      setForm(createEmptyForm());
      showToast(
        wasEdit
          ? `تم تحديث خيمة ${validation.data.tent_number}.`
          : `تمت إضافة خيمة ${validation.data.tent_number} للأولوية.`
      );
    } catch {
      setFormErrors({ form: 'تعذر الحفظ. حاول مرة أخرى.' });
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(tent) {
    setFormErrors({});
    setForm({
      id: tent.id,
      tent_number: tent.tent_number,
      has_elderly: Boolean(tent.has_elderly),
      elderly_count: tent.has_elderly ? tent.elderly_count || 1 : 0,
      has_sick: Boolean(tent.has_sick),
      sick_count: tent.has_sick ? tent.sick_count || 1 : 0,
      has_children: Boolean(tent.has_children),
      children_count: tent.has_children ? tent.children_count || 1 : 0,
      has_disability: Boolean(tent.has_disability),
      disability_count: tent.has_disability ? tent.disability_count || 1 : 0,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCancelEdit() {
    setFormErrors({});
    setForm(createEmptyForm());
  }

  async function handleCheckinChange(tent, nextStatus) {
    if (tent.checkin_status === nextStatus) return;
    try {
      await setCheckinStatus(tent.id, nextStatus);
      await refreshTents();
      showToast(`خيمة ${tent.tent_number}: ${CHECKIN_LABEL_MAP[nextStatus]}.`);
    } catch {
      showToast('تعذر تحديث حالة الفحص.', 'danger');
    }
  }

  async function handleConfirmResetCheckins() {
    try {
      await resetAllCheckins();
      await refreshTents();
      showToast('تم تصفير جميع فحوصات العاصفة.');
    } catch {
      showToast('تعذر تصفير الفحوصات.', 'danger');
    } finally {
      setResetModalOpen(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    try {
      await deletePriorityTent(deleteTarget.id);
      if (form.id === deleteTarget.id) {
        setForm(createEmptyForm());
      }
      await refreshTents();
      showToast('تم حذف الخيمة من قائمة الأولوية.');
    } catch {
      showToast('تعذر حذف الخيمة.', 'danger');
    } finally {
      setDeleteTarget(null);
    }
  }

  return (
    <section className="page-stack">
      <header className="page-header">
        <h2 className="page-title">الأولوية</h2>
        <p className="page-description">
          متابعة فحوصات العاصفة للخيام ذات الأولوية باستخدام الفئات والأعداد فقط.
        </p>
      </header>

      {!bannerDismissed ? (
        <div className="privacy-banner" role="note">
          <p className="privacy-banner__text">
            أرقام الخيام والفئات فقط — بدون أسماء أو أعمار أو تشخيصات طبية أو ملاحظات.
          </p>
          <button
            type="button"
            className="btn btn--outline btn--compact"
            onClick={handleDismissBanner}
          >
            فهمت
          </button>
        </div>
      ) : null}

      <div className="summary-grid" aria-label="ملخص فحوصات العاصفة">
        <div className="summary-stat summary-stat--not_checked">
          <span className="summary-stat__num">{counts.not_checked}</span>
          <span className="summary-stat__label">لم يُفحص</span>
        </div>
        <div className="summary-stat summary-stat--checked_safe">
          <span className="summary-stat__num">{counts.checked_safe}</span>
          <span className="summary-stat__label">آمن</span>
        </div>
        <div className="summary-stat summary-stat--needs_help">
          <span className="summary-stat__num">{counts.needs_help}</span>
          <span className="summary-stat__label">يحتاج مساعدة</span>
        </div>
      </div>

      <form className="card form-stack" onSubmit={handleSubmit} noValidate>
        <div className="row-between">
          <h3 className="card__title">
            {form.id ? `تعديل خيمة ${form.tent_number}` : 'إضافة خيمة للأولوية'}
          </h3>
          {form.id ? (
            <button type="button" className="link-btn" onClick={handleCancelEdit}>
              إلغاء التعديل
            </button>
          ) : null}
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="priority-tent-number">
            رقم الخيمة
          </label>
          <input
            id="priority-tent-number"
            className={formErrors.tent_number ? 'field-input field-input--error' : 'field-input'}
            type="text"
            inputMode="text"
            autoComplete="off"
            maxLength={MAX_TENT_NUMBER_LENGTH}
            placeholder="مثال: 42 أو A-12"
            value={form.tent_number}
            aria-invalid={Boolean(formErrors.tent_number)}
            aria-describedby={formErrors.tent_number ? 'priority-tent-error' : 'priority-tent-hint'}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, tent_number: e.target.value }));
              if (formErrors.tent_number || formErrors.form) {
                setFormErrors((prev) => ({ ...prev, tent_number: undefined, form: undefined }));
              }
            }}
          />
          {formErrors.tent_number ? (
            <p id="priority-tent-error" className="form-error" role="alert">
              {formErrors.tent_number}
            </p>
          ) : (
            <p id="priority-tent-hint" className="field-hint">
              أرقام أو حروف بدون مسافات أو أسماء (بحد أقصى {MAX_TENT_NUMBER_LENGTH}).
            </p>
          )}
        </div>

        <fieldset className="field-group">
          <legend className="field-label">الفئات والأعداد (1–{MAX_PRIORITY_COUNT})</legend>
          <div className="priority-flag-list">
            {FLAG_DEFS.map((flagDef) => {
              const enabled = form[flagDef.flagField];
              const count = form[flagDef.countField];
              return (
                <div key={flagDef.key} className="priority-flag-row">
                  <button
                    type="button"
                    className={
                      enabled
                        ? 'chip chip--active priority-flag-row__toggle'
                        : 'chip priority-flag-row__toggle'
                    }
                    aria-pressed={enabled}
                    onClick={() => toggleFlag(flagDef)}
                  >
                    {flagDef.label}
                  </button>

                  {enabled ? (
                    <div className="stepper" role="group" aria-label={`عدد ${flagDef.label}`}>
                      <button
                        type="button"
                        className="btn btn--outline stepper__btn"
                        aria-label={`إنقاص عدد ${flagDef.label}`}
                        disabled={count <= 1}
                        onClick={() => stepCount(flagDef, -1)}
                      >
                        -
                      </button>
                      <span className="stepper__value" aria-live="polite">
                        {count}
                      </span>
                      <button
                        type="button"
                        className="btn btn--outline stepper__btn"
                        aria-label={`زيادة عدد ${flagDef.label}`}
                        disabled={count >= MAX_PRIORITY_COUNT}
                        onClick={() => stepCount(flagDef, 1)}
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <span className="stepper__off">0</span>
                  )}
                </div>
              );
            })}
          </div>

          {formErrors.flags ? (
            <p className="form-error" role="alert">
              {formErrors.flags}
            </p>
          ) : null}
        </fieldset>

        {formErrors.form ? (
          <p className="form-error" role="alert">
            {formErrors.form}
          </p>
        ) : null}

        <button type="submit" className="btn btn--primary btn--block" disabled={saving}>
          {saving ? 'جاري الحفظ...' : form.id ? 'حفظ التعديلات' : 'حفظ في الأولوية'}
        </button>
      </form>

      <section className="card form-stack" aria-label="البحث والتصفية وتصفير الفحص">
        <div className="search-field">
          <label className="visually-hidden" htmlFor="priority-search">
            البحث برقم الخيمة
          </label>
          <input
            id="priority-search"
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

        <div className="chip-row" role="group" aria-label="تصفية حسب حالة الفحص">
          <button
            type="button"
            className={statusFilter === 'all' ? 'chip chip--pill chip--active' : 'chip chip--pill'}
            aria-pressed={statusFilter === 'all'}
            onClick={() => setStatusFilter('all')}
          >
            الكل ({counts.all})
          </button>
          {CHECKIN_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={
                statusFilter === opt.value
                  ? `chip chip--pill chip--active chip--checkin-${opt.value}`
                  : 'chip chip--pill'
              }
              aria-pressed={statusFilter === opt.value}
              onClick={() => setStatusFilter(opt.value)}
            >
              {opt.shortLabel} ({counts[opt.value]})
            </button>
          ))}
        </div>

        <div className="chip-row" role="group" aria-label="تصفية حسب الفئة">
          <button
            type="button"
            className={flagFilter === 'all' ? 'chip chip--pill chip--active' : 'chip chip--pill'}
            aria-pressed={flagFilter === 'all'}
            onClick={() => setFlagFilter('all')}
          >
            كل الفئات
          </button>
          {FLAG_DEFS.map((flagDef) => (
            <button
              key={flagDef.key}
              type="button"
              className={
                flagFilter === flagDef.key
                  ? 'chip chip--pill chip--active'
                  : 'chip chip--pill'
              }
              aria-pressed={flagFilter === flagDef.key}
              onClick={() => setFlagFilter(flagDef.key)}
            >
              {flagDef.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className="btn btn--outline btn--block"
          disabled={!canResetCheckins}
          onClick={() => setResetModalOpen(true)}
        >
          تصفير فحوصات العاصفة
        </button>
      </section>

      <section className="page-stack" aria-labelledby="priority-list-heading">
        <div className="row-between">
          <h3 id="priority-list-heading" className="section-title">
            قائمة الأولوية ({filteredTents.length})
          </h3>
          {hasActiveFilters ? (
            <button type="button" className="link-btn" onClick={resetFilters}>
              إعادة التصفية
            </button>
          ) : null}
        </div>

        {loading ? (
          <article className="card">
            <p className="card__body">جاري تحميل قائمة الأولوية...</p>
          </article>
        ) : tents.length === 0 ? (
          <article className="card">
            <p className="card__body">لا توجد خيام مسجلة في قائمة الأولوية بعد.</p>
          </article>
        ) : filteredTents.length === 0 ? (
          <article className="card">
            <p className="card__body">لا توجد خيام مطابقة للبحث أو التصفية الحالية.</p>
          </article>
        ) : (
          filteredTents.map((tent) => (
            <article key={tent.id} className="card priority-card">
              <div className="row-between">
                <strong className="tent-number">خيمة {tent.tent_number}</strong>
                <span className={`badge badge--checkin-${tent.checkin_status}`}>
                  {CHECKIN_LABEL_MAP[tent.checkin_status] || tent.checkin_status}
                </span>
              </div>

              <div className="badge-row">
                {FLAG_DEFS.filter((f) => tent[f.flagField]).map((f) => (
                  <span key={f.key} className="badge badge--flag">
                    {f.label} ({tent[f.countField] || 1})
                  </span>
                ))}
              </div>

              <span
                className="meta-text"
                title={formatAlertDateTime(tent.checkin_updated_at || tent.updated_at)}
              >
                آخر فحص: {formatRelativeArabic(tent.checkin_updated_at || tent.updated_at)}
              </span>

              <div className="chip-grid chip-grid--3" role="group" aria-label={`فحص خيمة ${tent.tent_number}`}>
                {CHECKIN_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={
                      tent.checkin_status === opt.value
                        ? `chip chip--wrap chip--active chip--checkin-${opt.value}`
                        : 'chip chip--wrap'
                    }
                    aria-pressed={tent.checkin_status === opt.value}
                    onClick={() => handleCheckinChange(tent, opt.value)}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>

              <div className="action-row">
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => handleEdit(tent)}
                >
                  تعديل
                </button>
                <button
                  type="button"
                  className="btn btn--danger-outline"
                  onClick={() => setDeleteTarget(tent)}
                >
                  حذف
                </button>
              </div>
            </article>
          ))
        )}
      </section>

      <ConfirmModal
        open={resetModalOpen}
        title="تصفير فحوصات العاصفة؟"
        description="ستعود حالة جميع الخيام إلى «لم يُفحص» استعداداً لعاصفة جديدة، مع بقاء الفئات والأعداد كما هي."
        confirmLabel="تصفير الفحوصات"
        cancelLabel="إلغاء"
        onConfirm={handleConfirmResetCheckins}
        onCancel={() => setResetModalOpen(false)}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={deleteTarget ? `حذف خيمة ${deleteTarget.tent_number}؟` : 'حذف الخيمة؟'}
        description="سيتم حذف هذه الخيمة وبياناتها نهائياً من قائمة الأولوية."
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
