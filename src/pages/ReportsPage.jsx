export default function ReportsPage() {
  return (
    <section className="page-stack">
      <header className="page-header">
        <h2 className="page-title">البلاغات</h2>
        <p className="page-description">
          تسجيل سريع لحالات الخيام برقم الخيمة فقط: غرق، تضرر، أو يحتاج مساعدة.
        </p>
      </header>

      <article className="card">
        <h3 className="card__title">قريباً في المهمة 6</h3>
        <p className="card__body">
          ستتيح هذه الشاشة إضافة البلاغات وتصفيتها وتغيير حالتها وحذفها بدون أي ملاحظات
          نصية حرة.
        </p>
      </article>
    </section>
  );
}
