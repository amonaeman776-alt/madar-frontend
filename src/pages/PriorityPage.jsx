export default function PriorityPage() {
  return (
    <section className="page-stack">
      <header className="page-header">
        <h2 className="page-title">الأولوية</h2>
        <p className="page-description">
          متابعة فحوصات العاصفة للخيام ذات الأولوية باستخدام الفئات والأعداد فقط.
        </p>
      </header>

      <p className="privacy-note">
        أرقام الخيام والفئات فقط — بدون أسماء أو أعمار أو تشخيصات طبية.
      </p>

      <article className="card">
        <h3 className="card__title">قريباً في المهمة 7</h3>
        <p className="card__body">
          ستعرض هذه الشاشة فئات كبار السن والمرضى والأطفال وذوي الإعاقة مع حالة الفحص
          بنقرة واحدة.
        </p>
      </article>
    </section>
  );
}
