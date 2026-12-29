export default function AlertsPage() {
  return (
    <section className="page-stack">
      <header className="page-header">
        <h2 className="page-title">التنبيهات</h2>
        <p className="page-description">
          إدخال تنبيهات المطر والرياح يدوياً وتجهيز رسائل واتساب وSMS عربية جاهزة للنسخ.
        </p>
      </header>

      <article className="card">
        <h3 className="card__title">قريباً في المهمة 5</h3>
        <p className="card__body">
          ستتضمن هذه الشاشة نموذج التنبيه ومعاينة رسائل واتساب وSMS (حتى 70 حرفاً مع
          التاريخ والوقت).
        </p>
      </article>
    </section>
  );
}
