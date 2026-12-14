import { Link } from '../context/RouterContext.tsx';

export function AppFooter({ marginTop = true }: { marginTop?: boolean }) {
  return (
    <footer
      className={`bg-light-surface-container-lowest border-t border-light-outline-variant ${marginTop ? 'mt-gutter-xl' : ''}`}
    >
      <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-xl">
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

        <div className="flex flex-col gap-gutter-xs">
          <h3 className="font-headline text-title-md text-light-on-surface mb-gutter-xs">
            Contact &amp; Support
          </h3>
          <p className="font-label text-label-md text-light-on-surface">
            Contact: N. SENTHIL KUMAR
          </p>
          <a
            href="tel:9841530747"
            className="font-label text-label-md text-light-primary hover:underline tabular-nums"
          >
            Contact Number: 9841530747
          </a>
          <a
            href="mailto:senprasenthil@gmail.com"
            className="font-label text-label-md text-light-primary hover:underline break-all"
          >
            senprasenthil@gmail.com
          </a>
        </div>
      </div>

      <div className="border-t border-light-outline-variant py-gutter-md px-gutter-md md:px-gutter-lg max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-gutter-sm">
        <p className="font-body text-body-sm text-light-on-surface-variant">
          © 2026 PointOnSales India Pvt. Ltd. All prices in ₹ (INR).
        </p>
        <p className="font-label text-label-md text-light-on-surface tabular-nums">
          Contact: N. SENTHIL KUMAR •{' '}
          <a href="tel:9841530747" className="text-light-primary hover:underline">
            9841530747
          </a>{' '}
          •{' '}
          <a href="mailto:senprasenthil@gmail.com" className="text-light-primary hover:underline">
            senprasenthil@gmail.com
          </a>
        </p>
      </div>
    </footer>
  );
}
