import { Link } from '../context/RouterContext.tsx';

export function AppFooter({ marginTop = true }: { marginTop?: boolean }) {
  return (
    <footer
      className={`bg-light-surface-container-lowest border-t border-light-outline-variant ${marginTop ? 'mt-gutter-xl' : ''}`}
    >
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl grid grid-cols-1 sm:grid-cols-3 gap-gutter-xl">
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                directions_car
              </span>
            </span>
            <span className="font-headline text-title-lg text-light-on-surface">
              PointOnSales
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            India&apos;s clean, transparent marketplace for pre-owned two-wheelers and four-wheelers.
          </p>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-headline text-title-md text-light-on-surface mb-gutter-xs">
            Marketplace
          </h3>
          <Link
            to="/listings"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary"
          >
            Browse Vehicles
          </Link>
          <Link
            to="/sell"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary"
          >
            Sell Your Vehicle
          </Link>
          <Link
            to="/my-listings"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary"
          >
            My Listings
          </Link>
          <Link
            to="/records"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary"
          >
            Saved Records
          </Link>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-headline text-title-md text-light-on-surface mb-gutter-xs">
            Popular Cities
          </h3>
          <Link
            to="/listings?city=Bengaluru"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary"
          >
            Bengaluru
          </Link>
          <Link
            to="/listings?city=Mumbai"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary"
          >
            Mumbai
          </Link>
          <Link
            to="/listings?city=Delhi+NCR"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary"
          >
            Delhi NCR
          </Link>
          <Link
            to="/listings?city=Pune"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary"
          >
            Pune
          </Link>
        </div>
      </div>

      <div className="border-t border-light-outline-variant py-gutter-md px-gutter-md md:px-gutter-lg max-w-7xl mx-auto flex items-center justify-center text-center">
        <p className="font-body text-body-sm text-light-on-surface-variant">
          © 2026 PointOnSales India Pvt. Ltd.
        </p>
      </div>
    </footer>
  );
}
