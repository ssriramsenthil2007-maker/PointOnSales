import { useEffect, useState } from 'react';
import { AppFooter } from '../components/AppFooter.tsx';
import { AppHeader } from '../components/AppHeader.tsx';
import { VehicleCard } from '../components/VehicleCard.tsx';
import { VehicleImage } from '../components/VehicleImage.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { Link, useRouter } from '../context/RouterContext.tsx';
import type { VehicleListing } from '../types.ts';
import { CITY_OPTIONS, HERO_VEHICLES_IMAGE } from '../utils/format.ts';

function StandoutContactCard({ className = '' }: { className?: string }) {
  return (
    <div
      className={`motion-box animate-card-enter rounded-lg border border-neutral-800 bg-black shadow-lg overflow-hidden ${className}`}
    >
      <div className="bg-[#0B0B0D] border-b border-neutral-800 px-gutter-md py-2.5 flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-xs">
          <span
            className="material-symbols-outlined text-title-md text-neutral-400"
            aria-hidden="true"
          >
            support_agent
          </span>
          <span className="font-label text-label-md uppercase tracking-wider text-neutral-400 whitespace-nowrap">
            Direct Contact &amp; Inquiries
          </span>
        </div>
        <span className="font-label text-label-sm text-neutral-400 whitespace-nowrap">
          PointOnSales
        </span>
      </div>

      <div className="p-gutter-md flex flex-col gap-gutter-md bg-black">
        <div className="flex items-center gap-gutter-sm">
          <span className="w-11 h-11 rounded-md bg-neutral-900 border border-neutral-800 text-neutral-300 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              person
            </span>
          </span>
          <div className="min-w-0">
            <p className="font-label text-label-sm uppercase tracking-wider text-neutral-400">
              Owner / Contact
            </p>
            <p className="font-headline text-title-lg sm:text-headline-sm text-white tracking-tight whitespace-nowrap">
              N.SENTHIL KUMAR
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <a
            href="tel:9841530747"
            className="motion-btn inline-flex items-center gap-gutter-xs px-gutter-md py-2 min-h-[42px] rounded bg-neutral-900 border border-neutral-700 text-white font-label text-label-lg tabular-nums hover:bg-neutral-800 hover:border-white whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md text-white" aria-hidden="true">
              call
            </span>
            <span>9841530747</span>
          </a>

          <a
            href="mailto:senprasenthil@gmail.com"
            className="motion-btn inline-flex items-center gap-gutter-xs px-gutter-md py-2 min-h-[42px] rounded bg-neutral-900 border border-neutral-700 text-white font-label text-label-md hover:bg-neutral-800 hover:border-white whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-title-md text-white shrink-0" aria-hidden="true">
              mail
            </span>
            <span>senprasenthil@gmail.com</span>
          </a>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const { user, authReady, login, register } = useAuth();
  const { navigate } = useRouter();

  // Front Login / Register state (when not signed in)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [showPw, setShowPw] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Normal Home Page state (when signed in)
  const [heroType, setHeroType] = useState<'all' | '2w' | '4w'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [featured, setFeatured] = useState<VehicleListing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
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
  }, [user]);

  const handleFrontLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    try {
      await login(loginIdentifier, loginPassword);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFrontRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    try {
      await register({
        fullName,
        mobile,
        city,
        password: regPassword,
      });
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroType !== 'all') params.set('type', heroType);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (selectedCity) params.set('city', selectedCity);
    const qs = params.toString();
    navigate(qs ? `/listings?${qs}` : '/listings');
  };

  if (!authReady) {
    return <div className="min-h-screen bg-light-surface" />;
  }

  // Separate Single Front Page with Website Overview + Login / Register before entering the Home Page
  if (!user) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <header className="bg-light-surface-container-lowest border-b border-light-outline-variant">
          <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  directions_car
                </span>
              </span>
              <span className="font-headline text-title-lg text-light-on-surface whitespace-nowrap">
                PointOnSales
              </span>
            </div>
            <span className="font-body text-body-sm text-light-on-surface-variant hidden sm:inline whitespace-nowrap">
              Verified Pre-Owned Bikes &amp; Cars
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center">
          <div className="max-w-6xl w-full mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
            {/* Left Column: Clear Customer Overview & Showcase */}
            <section className="lg:col-span-7 flex flex-col gap-gutter-lg animate-stagger-fade">
              <div className="flex flex-col gap-gutter-sm">
                <span className="font-label text-label-md uppercase tracking-wider text-light-primary">
                  Welcome to PointOnSales
                </span>
                <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
                  Buy &amp; sell verified used bikes and cars with confidence
                </h1>
                <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-prose">
                  PointOnSales is your trusted marketplace for inspected two-wheelers and four-wheelers. Sign in or register to explore available vehicles, list your own, and keep every sale record organized.
                </p>
              </div>

              <ul className="flex flex-col gap-2.5 border-t border-b border-light-outline-variant/70 py-gutter-md">
                <li className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface">
                  <span className="material-symbols-outlined text-title-md text-light-primary shrink-0" aria-hidden="true">
                    verified
                  </span>
                  <span>Inspected used cars, motorcycles, and city scooters ready to view</span>
                </li>
                <li className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface">
                  <span className="material-symbols-outlined text-title-md text-light-primary shrink-0" aria-hidden="true">
                    sell
                  </span>
                  <span>Direct dealer pricing with transparent vehicle history and details</span>
                </li>
                <li className="flex items-center gap-gutter-sm font-body text-body-md text-light-on-surface">
                  <span className="material-symbols-outlined text-title-md text-light-primary shrink-0" aria-hidden="true">
                    receipt_long
                  </span>
                  <span>Dedicated buyer, seller, and profit records built into your account</span>
                </li>
              </ul>

              <div className="group animate-hero-float rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container motion-box hover:border-light-primary shadow-sm w-full">
                <VehicleImage
                  src={HERO_VEHICLES_IMAGE}
                  alt="Used compact SUV and motorcycle on PointOnSales"
                  className="w-full aspect-video object-cover motion-zoom-img group-hover:scale-105"
                />
              </div>
            </section>

            {/* Right Column: Aligned Login / Register + Direct Contact */}
            <section className="lg:col-span-5 flex flex-col gap-gutter-md">
              <div className="animate-card-enter bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'login'}
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError('');
                    }}
                    className={
                      authMode === 'login'
                        ? 'py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary font-label text-label-lg transition-colors duration-state-change'
                        : 'py-gutter-sm rounded text-light-on-surface-variant font-label text-label-lg transition-colors duration-state-change'
                    }
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'register'}
                    onClick={() => {
                      setAuthMode('register');
                      setAuthError('');
                    }}
                    className={
                      authMode === 'register'
                        ? 'py-gutter-sm rounded bg-light-surface-container-lowest text-light-primary font-label text-label-lg transition-colors duration-state-change'
                        : 'py-gutter-sm rounded text-light-on-surface-variant font-label text-label-lg transition-colors duration-state-change'
                    }
                  >
                    Register
                  </button>
                </div>

                {authError && (
                  <div className="p-gutter-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
                    {authError}
                  </div>
                )}

                {authMode === 'login' ? (
                  <form key="front-login" onSubmit={handleFrontLogin} className="animate-slide-down flex flex-col gap-gutter-md">
                    <div>
                      <h2 className="font-headline text-headline-sm text-light-on-surface">
                        Sign in to continue
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Enter your mobile number or email to open PointOnSales.
                      </p>
                    </div>

                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        Mobile Number or Email
                      </span>
                      <input
                        type="text"
                        required
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        placeholder="+91 98450 72319 or you@example.in"
                        className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                      />
                    </label>

                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">Password</span>
                      <div className="relative flex items-center">
                        <input
                          type={showPw ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full min-h-[44px] pl-gutter-md pr-11 py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                        />
                        <button
                          type="button"
                          aria-label="Toggle password visibility"
                          onClick={() => setShowPw((prev) => !prev)}
                          className="absolute right-3 text-light-on-surface-variant hover:text-light-primary"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            {showPw ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </label>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="motion-btn w-full min-h-[46px] px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
                    >
                      {submitting ? 'Signing In...' : 'Sign In'}
                    </button>
                  </form>
                ) : (
                  <form key="front-register" onSubmit={handleFrontRegister} className="animate-slide-down flex flex-col gap-gutter-md">
                    <div>
                      <h2 className="font-headline text-headline-sm text-light-on-surface">
                        Create your account
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Register once to browse, list vehicles, and manage records.
                      </p>
                    </div>

                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">Full Name</span>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Aarav Mehta"
                        className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                      />
                    </label>

                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        Mobile Number (+91)
                      </span>
                      <input
                        type="tel"
                        required
                        inputMode="numeric"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="10-digit mobile number"
                        className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                      />
                    </label>

                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">City</span>
                      <select
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                      >
                        <option value="">Select your city</option>
                        {CITY_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-md text-light-on-surface">
                        Create Password
                      </span>
                      <input
                        type="password"
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="motion-btn w-full min-h-[46px] px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
                    >
                      {submitting ? 'Creating Account...' : 'Create Account'}
                    </button>
                  </form>
                )}
              </div>

              <StandoutContactCard className="w-full" />
            </section>
          </div>
        </main>

        <AppFooter marginTop={false} />
      </div>
    );
  }

  // Normal Home Page shown right after Login / Register
  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface animate-page-enter">
      <AppHeader active="home" />

      <main className="flex-1">
        {/* Hero Section with Search */}
        <section className="bg-light-surface-container-lowest border-b border-light-outline-variant">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl md:py-section grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg animate-stagger-fade">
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
                            ? 'px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary font-label text-label-md transition-colors duration-state-change'
                            : 'px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-md transition-colors duration-state-change'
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
                      {CITY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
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
                className="group animate-hero-float block rounded-lg overflow-hidden border border-light-outline-variant bg-light-surface-container motion-box hover:border-light-primary"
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

        {/* Standout Direct Contact Banner */}
        <section className="max-w-7xl mx-auto px-gutter-md md:px-gutter-lg pb-gutter-xl">
          <StandoutContactCard />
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
