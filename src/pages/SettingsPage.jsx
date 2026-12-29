export default function SettingsPage() {
  return (
    <section className="page-stack">
      <header className="page-header">
        <h2 className="page-title">الإعدادات</h2>
        <p className="page-description">
          إعدادات الخصوصية، الحذف التلقائي للبلاغات القديمة، والمسح الطارئ للبيانات.
        </p>
      </header>

      <article className="card">
        <h3 className="card__title">قريباً في المهمة 9</h3>
        <p className="card__body">
          ستتضمن هذه الشاشة خيار تثبيت التطبيق، مدة الحذف التلقائي، وزر حذف جميع
          البيانات بخطوتين.
        </p>
      </article>
    </section>
  );
}
