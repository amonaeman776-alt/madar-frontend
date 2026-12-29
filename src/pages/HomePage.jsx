import { useEffect, useState } from 'react';
import { listAlerts } from '../db/alertsRepo';
import { listReports } from '../db/reportsRepo';
import { listPriorityTents } from '../db/priorityRepo';


export default function HomePage() {
  const [stats, setStats] = useState({
    openReports: 0,
    uncheckedPriority: 0,
    needsHelpPriority: 0,
  });
  const [latestAlert, setLatestAlert] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [alerts, reports, priority] = await Promise.all([
          listAlerts(),
          listReports(),
          listPriorityTents(),
        ]);

        const openReports = reports.filter((r) => r.status === 'open').length;
        const uncheckedPriority = priority.filter(
          (p) => (p.checkinStatus || p.checkInStatus) === 'not_checked'
        ).length;
        const needsHelpPriority = priority.filter(
          (p) => (p.checkinStatus || p.checkInStatus) === 'needs_help'
        ).length;

        setStats({ openReports, uncheckedPriority, needsHelpPriority });

        if (alerts.length > 0) {
          const sorted = [...alerts].sort((a, b) => {
            const ta = Date.parse(a.createdAt || a.updatedAt || 0) || 0;
            const tb = Date.parse(b.createdAt || b.updatedAt || 0) || 0;
            return tb - ta;
          });
          setLatestAlert(sorted[0]);
        }
      } catch (err) {
        console.error('Error loading dashboard:', err);
      }
    }
    loadDashboard();
  }, []);

  const handleCopy = async () => {
    if (!latestAlert) return;
    const text =
      latestAlert.whatsappMessage ||
      latestAlert.smsMessage ||
      latestAlert.message ||
      latestAlert.text ||
      '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert('تعذر النسخ، انسخ الرسالة يدوياً.');
    }
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <h1>لوحة المتابعة</h1>
        <p>ملخص سريع لحالة المخيم الآن (يعمل بدون إنترنت)</p>
      </header>

      <section
        className="stats-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '0.75rem',
          marginBottom: '1.25rem',
        }}
      >
        <div className="card" style={{ textAlign: 'center', padding: '1rem 0.5rem' }}>
          <strong style={{ fontSize: '1.75rem', display: 'block', color: 'var(--color-primary, #0f5156)' }}>
            {stats.openReports}
          </strong>
          <span style={{ fontSize: '0.85rem' }}>بلاغات مفتوحة</span>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '1rem 0.5rem' }}>
          <strong style={{ fontSize: '1.75rem', display: 'block', color: '#b45309' }}>
            {stats.uncheckedPriority}
          </strong>
          <span style={{ fontSize: '0.85rem' }}>أولوية لم تُفحص</span>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '1rem 0.5rem' }}>
          <strong style={{ fontSize: '1.75rem', display: 'block', color: '#b91c1c' }}>
            {stats.needsHelpPriority}
          </strong>
          <span style={{ fontSize: '0.85rem' }}>بحاجة مساعدة</span>
        </div>
      </section>

      <section className="card" style={{ marginBottom: '1.25rem' }}>
        <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>آخر تنبيه طقس</h2>
        {latestAlert ? (
          <>
            <p style={{ whiteSpace: 'pre-line', marginBottom: '0.75rem', fontSize: '0.95rem' }}>
              {latestAlert.whatsappMessage || latestAlert.smsMessage || latestAlert.message || latestAlert.text}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCopy}
              style={{ minHeight: '48px', width: '100%' }}
            >
              {copied ? 'تم النسخ ✅' : 'نسخ رسالة التنبيه'}
            </button>
          </>
        ) : (
          <p style={{ color: '#64748b' }}>لا توجد تنبيهات مسجلة بعد.</p>
        )}
      </section>
    </div>
  );
}
