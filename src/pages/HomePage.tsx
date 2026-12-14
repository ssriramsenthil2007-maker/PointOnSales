import { useEffect, useState } from 'react';
import { AppFooter } from '../components/AppFooter.tsx';
import { AppHeader } from '../components/AppHeader.tsx';
import { VehicleCard } from '../components/VehicleCard.tsx';
import { VehicleImage } from '../components/VehicleImage.tsx';
import { Link, useRouter } from '../context/RouterContext.tsx';
import type { VehicleListing } from '../types.ts';
import { CITY_OPTIONS, HERO_VEHICLES_IMAGE } from '../utils/format.ts';

export function HomePage() {
  const { navigate } = useRouter();
  const [heroType, setHeroType] = useState<'all' | '2w' | '4w'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [featured, setFeatured] = useState<VehicleListing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/listings')
      .then((res) => (res.ok ? res.json() : { listings: [] }))
      .then((data: { listings?: VehicleListing[] }) => {
        if (active) {
          setFeatured((data.listings || []).slice(0, 3));
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroType !== 'all') params.set('type', heroType);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (selectedCity) params.set('city', selectedCity);
    const qs = params.toString();
    navigate(qs ? `/listings?${qs}` : '/listings');
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader active="home" />

      <main className="flex-1">
        {/* Hero Section with Search */}
        <section className="bg-light-surface-container-lowest border-b border-light-outline-variant">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl md:py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
              <div className="flex flex-col gap-gutter-sm">
                <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
                  Buy &amp; sell trusted used cars and two-wheelers across India
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-prose">
                  Compare inspected hatchbacks, SUVs, motorcycles, and scooters with transparent ₹ pricing and direct owner contact.
                </p>
              </div>

              {/* Search Box */}
              <form
                onSubmit={handleSearch}
                className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
              >
                <div className="flex flex-wrap items-center gap-gutter-sm" role="tablist" aria-label="Vehicle category">
                  {(
                    [
                      { key: 'all', label: 'All Vehicles' },
                      { key: '2w', label: 'Two-Wheelers' },
                      { key: '4w', label: 'Four-Wheelers' },
                    ] as const
                  ).map((tab) => {
                    const active = heroType === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setHeroType(tab.key)}
                        className={
                          active
                            ? 'px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-md transition-colors duration-state-change'
                            : 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-md transition-colors duration-state-change'
                        }
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm">
                  <div className="sm:col-span-5 relative flex items-center">
                    <span
                      className="material-symbols-outlined absolute left-3 text-light-on-surface-variant text-title-lg pointer-events-none"
                      aria-hidden="true"
                    >
                      search
                    </span>
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="Search by brand or model"
                      placeholder="Search Creta, Swift, Classic 350..."
                      className="w-full min-h-[44px] pl-10 pr-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <select
                      value={selectedCity}
                      onChange={(e) => setSelectedCity(e.target.value)}
                      aria-label="Select City"
                      className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                    >
                      <option value="">All Cities in India</option>
                      {CITY_OPTIONS.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      className="motion-btn w-full min-h-[44px] inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
                    >
                      <span>Search</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>

            <div className="lg:col-span-5">
              <Link
                to="/listings"
                aria-label="Browse all used cars and two-wheelers"
                className="group block rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container motion-box hover:border-light-primary"
              >
                <VehicleImage
                  src={HERO_VEHICLES_IMAGE}
                  alt="Used compact SUV and motorcycle ready for sale on PointOnSales"
                  className="w-full aspect-video object-cover motion-zoom-img group-hover:scale-105"
                />
              </Link>
            </div>
          </div>
        </section>

        {/* Browse by Category */}
        <section className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl">
          <div className="flex items-center justify-between gap-gutter-md mb-gutter-lg">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Browse by Vehicle Type
            </h2>
            <Link to="/listings" className="font-label text-label-lg text-light-primary hover:underline">
              View all listings
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            <Link
              to="/listings?type=4w"
              style={{ animationDelay: '0ms' }}
              className="group motion-box animate-card-enter bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex items-center justify-between gap-gutter-md hover:border-light-primary hover:bg-light-surface-container-low"
            >
              <div className="flex items-center gap-gutter-md">
                <span className="w-12 h-12 rounded-md bg-light-surface-container flex items-center justify-center text-light-primary shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    directions_car
                  </span>
                </span>
                <div>
                  <h3 className="font-headline text-title-md text-light-on-surface group-hover:text-light-primary transition-colors">Used Cars</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    From ₹2,40,000
                  </p>
                </div>
              </div>
              <span className="material-symbols-outlined text-title-md text-light-on-surface-variant transition-transform duration-200 group-hover:translate-x-1 group-hover:text-light-primary" aria-hidden="true">
                arrow_forward
              </span>
            </Link>

            <Link
              to="/listings?type=2w&subType=motorcycle"
              style={{ animationDelay: '50ms' }}
              className="group motion-box animate-card-enter bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex items-center justify-between gap-gutter-md hover:border-light-primary hover:bg-light-surface-container-low"
            >
              <div className="flex items-center gap-gutter-md">
                <span className="w-12 h-12 rounded-md bg-light-surface-container flex items-center justify-center text-light-primary shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    two_wheeler
                  </span>
                </span>
                <div>
                  <h3 className="font-headline text-title-md text-light-on-surface group-hover:text-light-primary transition-colors">Motorcycles</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    From ₹45,000
                  </p>
                </div>
              </div>
              <span className="material-symbols-outlined text-title-md text-light-on-surface-variant transition-transform duration-200 group-hover:translate-x-1 group-hover:text-light-primary" aria-hidden="true">
                arrow_forward
              </span>
            </Link>

            <Link
              to="/listings?type=2w&subType=scooter"
              style={{ animationDelay: '100ms' }}
              className="group motion-box animate-card-enter bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex items-center justify-between gap-gutter-md hover:border-light-primary hover:bg-light-surface-container-low"
            >
              <div className="flex items-center gap-gutter-md">
                <span className="w-12 h-12 rounded-md bg-light-surface-container flex items-center justify-center text-light-primary shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    electric_moped
                  </span>
                </span>
                <div>
                  <h3 className="font-headline text-title-md text-light-on-surface group-hover:text-light-primary transition-colors">City Scooters</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    From ₹32,000
                  </p>
                </div>
              </div>
              <span className="material-symbols-outlined text-title-md text-light-on-surface-variant transition-transform duration-200 group-hover:translate-x-1 group-hover:text-light-primary" aria-hidden="true">
                arrow_forward
              </span>
            </Link>

            <Link
              to="/sell"
              style={{ animationDelay: '150ms' }}
              className="group motion-box animate-card-enter bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex items-center justify-between gap-gutter-md hover:border-light-primary hover:bg-light-surface-container-low"
            >
              <div className="flex items-center gap-gutter-md">
                <span className="w-12 h-12 rounded-md bg-light-surface-container flex items-center justify-center text-light-primary shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    sell
                  </span>
                </span>
                <div>
                  <h3 className="font-headline text-title-md text-light-on-surface group-hover:text-light-primary transition-colors">Sell Your Vehicle</h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    List free in 2 mins
                  </p>
                </div>
              </div>
              <span className="material-symbols-outlined text-title-md text-light-on-surface-variant transition-transform duration-200 group-hover:translate-x-1 group-hover:text-light-primary" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>

        {/* Featured Vehicles */}
        <section className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg pb-section">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md mb-gutter-lg">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Featured Verified Vehicles
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Handpicked two-wheelers and four-wheelers with verified RC &amp; inspection
              </p>
            </div>
            <Link
              to="/listings"
              className="motion-btn inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[40px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-primary font-label text-label-lg hover:bg-light-surface-container-low"
            >
              <span>Explore All</span>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md h-80 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {featured.map((listing, idx) => (
                <VehicleCard key={listing.id} listing={listing} variant="featured" index={idx} />
              ))}
            </div>
          )}
        </section>

        {/* Sell CTA Banner */}
        <section className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg pb-section">
          <div className="bg-light-primary text-light-on-primary rounded-lg p-gutter-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-light-on-primary">
                Planning to sell your bike or car?
              </h2>
              <p className="font-body text-body-md text-light-on-primary-container">
                List your two-wheeler or four-wheeler in minutes and connect directly with verified buyers.
              </p>
            </div>
            <Link
              to="/sell"
              className="motion-btn shrink-0 inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[44px] rounded bg-light-surface-container-lowest text-light-primary font-label text-label-lg hover:bg-light-surface-container-low"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                add_circle
              </span>
              <span>Post Your Vehicle</span>
            </Link>
          </div>
        </section>
      </main>

      <AppFooter marginTop={false} />
    </div>
  );
}
