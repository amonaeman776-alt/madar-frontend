import { Component, useEffect, useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import AppRoutes from './routes.jsx';

import {
  checkBackendHealth,
  pullFromBackend,
  mergeRecordsById,
} from '../services/syncService';
import { listAlerts, bulkUpsertAlerts } from '../db/alertsRepo';
import { listReports, bulkUpsertReports } from '../db/reportsRepo';
import { listPriorityTents, bulkUpsertPriorityTents } from '../db/priorityRepo';

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div dir="rtl" style={{ padding: '24px', textAlign: 'center' }}>
          <h2>حدث خطأ غير متوقع في الواجهة</h2>
          <p>يمكنك إعادة تحميل الصفحة والاحتفاظ ببياناتك المحلية.</p>
          <button type="button" onClick={() => window.location.reload()}>
            إعادة التحميل
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function normalizeForMerge(item = {}) {
  return {
    ...item,
    updatedAt: item.updated_at || item.updatedAt || '',
    createdAt: item.created_at || item.createdAt || '',
  };
}

export default function App() {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [bannerText, setBannerText] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function hydrateFromCloud(reason) {
      if (!navigator.onLine) {
        if (!cancelled) setBannerText('وضع عدم الاتصال — يتم العمل محلياً');
        return;
      }

      try {
        await checkBackendHealth().catch(() => null);
        const remote = await pullFromBackend();
        if (cancelled || !remote) return;

        const [localAlerts, localReports, localPriority] = await Promise.all([
          listAlerts(),
          listReports(),
          listPriorityTents(),
        ]);

        const mergedAlerts = mergeRecordsById(
          localAlerts.map(normalizeForMerge),
          (remote.alerts || []).map(normalizeForMerge)
        );
        const mergedReports = mergeRecordsById(
          localReports.map(normalizeForMerge),
          (remote.reports || []).map(normalizeForMerge)
        );
        const mergedPriority = mergeRecordsById(
          localPriority.map(normalizeForMerge),
          (remote.priority || []).map(normalizeForMerge)
        );

        await Promise.all([
          bulkUpsertAlerts(mergedAlerts),
          bulkUpsertReports(mergedReports),
          bulkUpsertPriorityTents(mergedPriority),
        ]);

        if (!cancelled && reason === 'reconnect') {
          setBannerText('عاد الاتصال — تم تحديث البيانات السحابية');
          setTimeout(() => {
            if (!cancelled) setBannerText('');
          }, 4000);
        }
      } catch {
        // نبقي التطبيق شغالاً على IndexedDB دون مقاطعة المستخدم
      }
    }

    function handleOnline() {
      setIsOnline(true);
      hydrateFromCloud('reconnect');
    }

    function handleOffline() {
      setIsOnline(false);
      setBannerText('وضع عدم الاتصال — يتم العمل محلياً');
    }

    hydrateFromCloud('boot');
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <AppErrorBoundary>
      <BrowserRouter>
        {(!isOnline || bannerText) && (
          <div
            dir="rtl"
            role="status"
            style={{
              background: isOnline ? '#0f766e' : '#92400e',
              color: '#ffffff',
              fontSize: '13px',
              padding: '6px 12px',
              textAlign: 'center',
            }}
          >
            {bannerText || 'وضع عدم الاتصال — يتم العمل محلياً'}
          </div>
        )}
        <AppRoutes />
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
