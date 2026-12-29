import { useEffect, useState } from 'react';
import { wipeAllData } from '../db/index';
import { deleteAlertsOlderThan } from '../db/alertsRepo';
import { deleteResolvedReportsOlderThan } from '../db/reportsRepo';


const RETENTION_KEY = 'madar_retention_days';

export default function SettingsPage() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [retentionDays, setRetentionDays] = useState(() => {
    return localStorage.getItem(RETENTION_KEY) || '14';
  });
  const [wipeStep, setWipeStep] = useState(0); // 0: عادي، 1: تأكيد، 2: تم المسح
  const [message, setMessage] = useState('');

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const applyRetentionCleanup = async (daysValue) => {
    if (daysValue === 'off') return;
    const days = Number(daysValue);
    if (!Number.isFinite(days) || days <= 0) return;
    const cutoffIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    await Promise.all([
      deleteAlertsOlderThan(cutoffIso),
      deleteResolvedReportsOlderThan(cutoffIso),
    ]);
  };

  const handleRetentionChange = async (e) => {
    const value = e.target.value;
    setRetentionDays(value);
    localStorage.setItem(RETENTION_KEY, value);
    try {
      await applyRetentionCleanup(value);
      setMessage(
        value === 'off'
          ? 'تم إيقاف الحذف التلقائي.'
          : `تم حفظ الإعداد (${value} يوم) وتنظيف السجلات القديمة.`
      );
    } catch (err) {
      console.error(err);
      setMessage('تم حفظ المدة، لكن تعذر التنظيف الآن.');
    }
  };

  const handleWipeAll = async () => {
    if (wipeStep === 0) {
      setWipeStep(1);
      return;
    }
    try {
      await wipeAllData();
      localStorage.removeItem(RETENTION_KEY);
      setWipeStep(2);
      setMessage('تم مسح جميع البيانات من الجهاز بنجاح.');
    } catch (err) {
      console.error(err);
      setMessage('حدث خطأ أثناء المسح.');
    }
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <h1>الإعدادات والخصوصية</h1>
        <p>كل البيانات محفوظة على هذا الجهاز فقط.</p>
      </header>

      {message && (
        <div className="card" style={{ backgroundColor: '#e6f4f1', marginBottom: '1rem', padding: '0.75rem' }}>
          {message}
        </div>
      )}

      <section className="card" style={{ marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>تثبيت التطبيق</h2>
        {installPrompt ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleInstall}
            style={{ minHeight: '48px', width: '100%' }}
          >
            تثبيت مدار على الجهاز
          </button>
        ) : (
          <p style={{ fontSize: '0.9rem', color: '#64748b' }}>
            التطبيق مثبت مسبقاً أو يمكنك إضافته للشاشة الرئيسية من قائمة المتصفح.
          </p>
        )}
      </section>

      <section className="card" style={{ marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>الحذف التلقائي للسجلات القديمة</h2>
        <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '0.75rem' }}>
          يمسح البلاغات المحلولة والتنبيهات القديمة فقط. قائمة الأولوية لا تُحذف تلقائياً.
        </p>
        <select
          value={retentionDays}
          onChange={handleRetentionChange}
          style={{ width: '100%', minHeight: '48px', padding: '0.5rem', borderRadius: '8px' }}
        >
          <option value="7">7 أيام</option>
          <option value="14">14 يوم</option>
          <option value="30">30 يوم</option>
          <option value="off">إيقاف الحذف التلقائي</option>
        </select>
      </section>

      <section className="card" style={{ borderColor: '#dc2626' }}>
        <h2 style={{ fontSize: '1.1rem', color: '#b91c1c', marginBottom: '0.5rem' }}>المسح الطارئ (Wipe All)</h2>
        <p style={{ fontSize: '0.85rem', marginBottom: '0.75rem' }}>
          يمسح فوراً جميع التنبيهات والبلاغات وقائمة الأولوية من الجهاز ولا يمكن التراجع عنه.
        </p>
        <button
          type="button"
          onClick={handleWipeAll}
          style={{
            minHeight: '48px',
            width: '100%',
            backgroundColor: wipeStep === 1 ? '#991b1b' : '#dc2626',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            fontWeight: 'bold',
            cursor: 'pointer',
          }}
        >
          {wipeStep === 0 && 'مسح جميع البيانات'}
          {wipeStep === 1 && 'تأكيد نهائي: امسح كل شيء الآن!'}
          {wipeStep === 2 && 'تم المسح بنجاح'}
        </button>
        {wipeStep === 1 && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setWipeStep(0)}
            style={{ minHeight: '48px', width: '100%', marginTop: '0.5rem' }}
          >
            إلغاء
          </button>
        )}
      </section>
    </div>
  );
}
