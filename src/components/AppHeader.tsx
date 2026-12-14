import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { Link, useRouter } from '../context/RouterContext.tsx';

export type NavSection = 'home' | 'listings' | 'sell' | 'my-listings' | 'records';

export function AppHeader({ active }: { active?: NavSection }) {
  const { user, logout } = useAuth();
  const { navigate } = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ key: NavSection; label: string; to: string }> = [
    { key: 'home', label: 'Home', to: '/' },
    { key: 'listings', label: 'Browse Vehicles', to: '/listings' },
    { key: 'sell', label: 'Sell Vehicle', to: '/sell' },
    { key: 'my-listings', label: 'My Listings', to: '/my-listings' },
    { key: 'records', label: 'Saved Records', to: '/records' },
  ];

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
        <Link to="/" className="group flex items-center gap-gutter-sm shrink-0">
          <span className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center transition-transform duration-200 group-hover:scale-105 group-hover:-rotate-3">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              directions_car
            </span>
          </span>
          <span className="font-headline text-title-lg text-light-on-surface">
            PointOnSales
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-lg">
          {navItems.map((item) => {
            const isActive = active === item.key;
            return (
              <Link
                key={item.key}
                to={item.to}
                className={
                  isActive
                    ? 'font-label text-label-lg text-light-primary border-b-2 border-light-primary py-5'
                    : 'font-label text-label-lg text-light-on-surface-variant hover:text-light-primary py-5 transition-colors duration-state-change'
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-gutter-sm">
          {user ? (
            <div className="flex items-center gap-gutter-sm">
              <Link
                to="/my-listings"
                className="inline-flex items-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs min-h-[40px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change shrink-0"
              >
                <span className="w-6 h-6 rounded-full bg-light-primary text-light-on-primary text-label-sm flex items-center justify-center">
                  {user.initials}
                </span>
                <span className="hidden sm:inline">{user.fullName}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center px-gutter-sm py-gutter-xs min-h-[40px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant font-label text-label-md hover:border-light-primary hover:text-light-primary transition-colors duration-state-change shrink-0"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs min-h-[40px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-primary font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change shrink-0"
            >
              <span
                className="material-symbols-outlined text-title-md hidden sm:inline-block"
                aria-hidden="true"
              >
                person
              </span>
              <span>Login / Register</span>
            </Link>
          )}

          <button
            type="button"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-light-outline-variant text-light-on-surface"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {mobileOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="animate-slide-down md:hidden border-t border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-md flex flex-col gap-gutter-sm"
        >
          {navItems.map((item) => {
            const isActive = active === item.key;
            return (
              <Link
                key={item.key}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={
                  isActive
                    ? 'px-gutter-md py-gutter-sm rounded bg-light-surface-container-low font-label text-label-lg text-light-primary'
                    : 'px-gutter-md py-gutter-sm rounded font-label text-label-lg text-light-on-surface-variant'
                }
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
