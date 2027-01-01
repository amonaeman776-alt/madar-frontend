import { useEffect, useState } from 'react';
import { wipeAllData } from '../db/index';
import { deleteAlertsOlderThan, listAlerts } from '../db/alertsRepo';
import { deleteResolvedReportsOlderThan, listReports } from '../db/reportsRepo';
import { listPriorityTents } from '../db/priorityRepo';
import { syncWithBackend } from '../services/syncService';

const RETENTION_KEY = 'madar_retention_days';

export default function SettingsPage() {
  const [retentionDays, setRetentionDays] = useState(() => {
    const saved = localStorage.getItem(RETENTION_KEY);
    return saved ? Number(saved) : 30;
  });
  const [statusMessage, setStatusMessage] = useState('');
  const [syncStatus, setSyncStatus] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    localStorage.setItem(RETENTION_KEY, String(retentionDays));
  }, [retentionDays]);

  async function handleSyncNow() {
    try {
      setIsSyncing(true);
      setSyncStatus('جاري المزامنة...');

      const [alerts, reports, priority] = await Promise.all([
        listAlerts(),
        listReports(),
        listPriorityTents(),
      ]);

      const result = await syncWithBackend({ alerts, reports, priority });
      setSyncStatus(
        `تمت المزامنة (${result.counts.reports} بلاغ، ${result.counts.alerts} تنبيه، ${result.counts.priority} أولوية)`
      );
    } catch {
      setSyncStatus('تعذرت المزامنة — تأكدي من الاتصال أو تشغيل السيرفر');
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleCleanupOldData() {
    try {
      await Promise.all([
        deleteAlertsOlderThan(retentionDays),
        deleteResolvedReportsOlderThan(retentionDays),
      ]);
      setStatusMessage(`تم حذف البيانات الأقدم من ${retentionDays} يوم.`);
    } catch {
      setStatusMessage('تعذر تنظيف البيانات القديمة.');
    }
  }

  async function handleWipeAll() {
    try {
      await wipeAllData();
      setStatusMessage('تم مسح جميع البيانات المحلية.');
    } catch {
      setStatusMessage('تعذر مسح البيانات.');
    }
  }

  return (
    <div className="page settings-page" dir="rtl">
      <h2>الإعدادات والمزامنة</h2>

      <section className="card">
        <h3>مزامنة البيانات مع السيرفر</h3>
        <p>إرسال البلاغات والتنبيهات وقائمة الأولوية المحفوظة محلياً إلى قاعدة البيانات.</p>
        <button type="button" onClick={handleSyncNow} disabled={isSyncing}>
          {isSyncing ? 'جاري المزامنة...' : 'مزامنة الآن'}
        </button>
        {syncStatus && <p>{syncStatus}</p>}
      </section>

      <section className="card">
        <h3>مدة الاحتفاظ بالبيانات</h3>
        <label htmlFor="retention-select">حذف السجلات القديمة بعد:</label>
        <select
          id="retention-select"
          value={retentionDays}
          onChange={(e) => setRetentionDays(Number(e.target.value))}
        >
          <option value={7}>7 أيام</option>
          <option value={14}>14 يوم</option>
          <option value={30}>30 يوم</option>
          <option value={90}>90 يوم</option>
        </select>
        <button type="button" onClick={handleCleanupOldData}>
          تنظيف البيانات القديمة
        </button>
      </section>

      <section className="card danger-zone">
        <h3>إدارة البيانات المحلية</h3>
        <button type="button" onClick={handleWipeAll}>
          مسح جميع البيانات
        </button>
        {statusMessage && <p>{statusMessage}</p>}
      </section>
    </div>
  );
}
