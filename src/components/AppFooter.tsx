import { useAuth } from '../context/AuthContext.tsx';
import { Link, useRouter } from '../context/RouterContext.tsx';

export function AppFooter({ marginTop = true }: { marginTop?: boolean }) {
  const { user } = useAuth();
  const { navigate } = useRouter();

  const handleFooterClick = (e: React.MouseEvent<HTMLElement>) => {
    if (user) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('a')) return;
    navigate('/auth');
  };

  return (
    <footer
      onClick={handleFooterClick}
      className={`bg-light-surface-container-lowest border-t-2 border-light-outline-variant ${marginTop ? 'mt-gutter-xl' : ''} ${!user ? 'cursor-pointer' : ''}`}
    >
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl grid grid-cols-1 sm:grid-cols-3 gap-gutter-xl items-start">
        <div className="flex flex-col gap-gutter-sm max-w-xs sm:justify-self-start">
          <Link to={user ? '/' : '/auth'} className="flex items-center gap-gutter-sm group">
            <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                directions_car
              </span>
            </span>
            <span className="font-headline font-extrabold text-title-lg text-light-on-surface group-hover:text-light-primary transition-colors">
              PointOnSales
            </span>
          </Link>
          <p className="font-body font-semibold text-body-sm text-light-on-surface/85">
            India&apos;s clean, transparent marketplace for pre-owned two-wheelers and four-wheelers.
          </p>
        </div>

        <div className="flex flex-col gap-gutter-xs sm:justify-self-center">
          <h3 className="font-headline font-bold text-title-md text-light-on-surface mb-gutter-xs">
            Marketplace
          </h3>
          <Link
            to={user ? '/listings' : '/auth'}
            className="font-body font-semibold text-body-md text-light-on-surface/90 hover:text-light-primary"
          >
            Browse Vehicles
          </Link>
          <Link
            to={user ? '/sell' : '/auth'}
            className="font-body font-semibold text-body-md text-light-on-surface/90 hover:text-light-primary"
          >
            Sell Your Vehicle
          </Link>
          <Link
            to={user ? '/my-listings' : '/auth'}
            className="font-body font-semibold text-body-md text-light-on-surface/90 hover:text-light-primary"
          >
            My Listings
          </Link>
          <Link
            to={user ? '/records' : '/auth'}
            className="font-body font-semibold text-body-md text-light-on-surface/90 hover:text-light-primary"
          >
            Saved Records
          </Link>
        </div>

        <div className="flex flex-col gap-gutter-xs sm:justify-self-end">
          <h3 className="font-headline font-bold text-title-md text-light-on-surface mb-gutter-xs">
            Popular Cities
          </h3>
          <Link
            to={user ? '/listings?city=Bengaluru' : '/auth'}
            className="font-body font-semibold text-body-md text-light-on-surface/90 hover:text-light-primary"
          >
            Bengaluru
          </Link>
          <Link
            to={user ? '/listings?city=Mumbai' : '/auth'}
            className="font-body font-semibold text-body-md text-light-on-surface/90 hover:text-light-primary"
          >
            Mumbai
          </Link>
          <Link
            to={user ? '/listings?city=Delhi+NCR' : '/auth'}
            className="font-body font-semibold text-body-md text-light-on-surface/90 hover:text-light-primary"
          >
            Delhi NCR
          </Link>
          <Link
            to={user ? '/listings?city=Pune' : '/auth'}
            className="font-body font-semibold text-body-md text-light-on-surface/90 hover:text-light-primary"
          >
            Pune
          </Link>
        </div>
      </div>

      <div className="border-t border-light-outline-variant py-gutter-md px-gutter-md md:px-gutter-lg max-w-7xl mx-auto flex items-center justify-center text-center">
        <p className="font-body font-semibold text-body-sm text-light-on-surface/85">
          © 2026 PointOnSales India Pvt. Ltd.
        </p>
      </div>
    </footer>
  );
}
