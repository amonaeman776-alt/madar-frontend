export default function HomePage() {
  return (
    <section className="page-stack">
      <header className="page-header">
        <h2 className="page-title">الرئيسية</h2>
        <p className="page-description">
          أداة خفيفة لمنسق المخيم لإدارة تنبيهات الطقس وبلاغات الخيام وقائمة الأولوية.
        </p>
      </header>

      <p className="privacy-note">
        لا يجمع التطبيق أي أسماء أو أرقام هواتف أو مواقع GPS. أرقام الخيام فقط.
      </p>

      <article className="card">
        <h3 className="card__title">حالة الإعداد الأولي</h3>
        <p className="card__body">
          تم تجهيز الواجهة العربية (RTL) وتطبيق PWA للعمل دون إنترنت. سيتم إضافة التخزين
          المحلي والميزات في المهام التالية.
        </p>
      </article>
    </section>
  );
}
