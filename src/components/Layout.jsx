import { NavLink, Outlet } from 'react-router-dom';
import {
  AlertIcon,
  HomeIcon,
  PriorityIcon,
  ReportIcon,
  SettingsIcon,
} from './Icons.jsx';

const NAV_ITEMS = [
  { to: '/', label: 'الرئيسية', Icon: HomeIcon, end: true },
  { to: '/alerts', label: 'التنبيهات', Icon: AlertIcon },
  { to: '/reports', label: 'البلاغات', Icon: ReportIcon },
  { to: '/priority', label: 'الأولوية', Icon: PriorityIcon },
];

export default function Layout() {
  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar__brand">
          <h1 className="top-bar__title">مدار</h1>
          <span className="top-bar__subtitle">تنسيق المخيم في الشتاء</span>
        </div>

        <NavLink
          to="/settings"
          className="icon-button"
          aria-label="الإعدادات"
          title="الإعدادات"
        >
          <SettingsIcon />
        </NavLink>
      </header>

      <main className="app-main">
        <Outlet />
      </main>

      <nav className="bottom-nav" aria-label="التنقل الرئيسي">
        <ul className="bottom-nav__list">
          {NAV_ITEMS.map(({ to, label, Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className={({ isActive }) =>
                  isActive
                    ? 'bottom-nav__link bottom-nav__link--active'
                    : 'bottom-nav__link'
                }
              >
                <Icon className="bottom-nav__icon" />
                <span>{label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
