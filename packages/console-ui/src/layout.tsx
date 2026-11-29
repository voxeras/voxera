import { NavLink, Outlet } from 'react-router-dom';
import { useAuth, type StaffRole } from './auth';
import { cx } from './ui';

export interface NavItem {
  to: string;
  label: string;
  /** Hide the item from staff without these roles (superadmin sees everything). */
  roles?: StaffRole[];
}

export function ConsoleLayout({ consoleName, accent, nav }: { consoleName: string; accent: string; nav: NavItem[] }) {
  const { staff, logout, can } = useAuth();
  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-card">
        <div className="border-b border-line px-5 py-4">
          <p className="text-sm font-bold">Voxera</p>
          <p className={cx('text-xs font-semibold uppercase tracking-widest', accent)}>{consoleName}</p>
        </div>
        <nav className="flex-1 space-y-0.5 p-3">
          {nav
            .filter((item) => !item.roles || can(...item.roles))
            .map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cx('block rounded-lg px-3 py-2 text-sm font-medium', isActive ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100')
                }
              >
                {item.label}
              </NavLink>
            ))}
        </nav>
        <div className="border-t border-line p-4 text-xs">
          <p className="truncate font-semibold">{staff?.name}</p>
          <p className="truncate text-slate-500">{staff?.email}</p>
          <p className="mt-1 text-slate-400">{staff?.roles.join(', ')}</p>
          <button type="button" onClick={logout} className="mt-3 font-semibold text-slate-600 hover:text-ink">
            Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
