import { useEffect, useMemo, useState } from 'react';
import { AppFooter } from '../components/AppFooter.tsx';
import { AppHeader } from '../components/AppHeader.tsx';
import { BackButton } from '../components/BackButton.tsx';
import { VehicleCard } from '../components/VehicleCard.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import type { VehicleListing } from '../types.ts';
import { BRAND_OPTIONS, CITY_OPTIONS } from '../utils/format.ts';

export function ListingsPage() {
  const { searchParams, navigate } = useRouter();

  const [type, setType] = useState(searchParams.get('type') || 'all');
  const [subType, setSubType] = useState(searchParams.get('subType') || 'all');
  const [brand, setBrand] = useState(searchParams.get('brand') || 'all');
  const [price, setPrice] = useState(searchParams.get('price') || 'all');
  const [city, setCity] = useState(searchParams.get('city') || 'all');
  const [year, setYear] = useState(searchParams.get('year') || 'all');
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [listings, setListings] = useState<VehicleListing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setType(searchParams.get('type') || 'all');
    setSubType(searchParams.get('subType') || 'all');
    setBrand(searchParams.get('brand') || 'all');
    setPrice(searchParams.get('price') || 'all');
    setCity(searchParams.get('city') || 'all');
    setYear(searchParams.get('year') || 'all');
    setQuery(searchParams.get('q') || '');
    setSort(searchParams.get('sort') || 'featured');
  }, [searchParams]);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (type !== 'all') params.set('type', type);
    if (subType !== 'all') params.set('subType', subType);
    if (brand !== 'all') params.set('brand', brand);
    if (price !== 'all') params.set('price', price);
    if (city !== 'all') params.set('city', city);
    if (year !== 'all') params.set('year', year);
    if (query.trim()) params.set('q', query.trim());
    if (sort !== 'featured') params.set('sort', sort);
    return params.toString();
  }, [type, subType, brand, price, city, year, query, sort]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/listings${queryString ? `?${queryString}` : ''}`)
      .then((res) => (res.ok ? res.json() : { listings: [] }))
      .then((data: { listings?: VehicleListing[] }) => {
        if (active) {
          setListings(data.listings || []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [queryString]);

  const syncUrl = (next: {
    type?: string;
    subType?: string;
    brand?: string;
    price?: string;
    city?: string;
    year?: string;
    q?: string;
    sort?: string;
  }) => {
    const t = next.type ?? type;
    const st = next.subType ?? subType;
    const b = next.brand ?? brand;
    const p = next.price ?? price;
    const c = next.city ?? city;
    const y = next.year ?? year;
    const qVal = next.q ?? query;
    const s = next.sort ?? sort;

    const params = new URLSearchParams();
    if (t !== 'all') params.set('type', t);
    if (st !== 'all') params.set('subType', st);
    if (b !== 'all') params.set('brand', b);
    if (p !== 'all') params.set('price', p);
    if (c !== 'all') params.set('city', c);
    if (y !== 'all') params.set('year', y);
    if (qVal.trim()) params.set('q', qVal.trim());
    if (s !== 'featured') params.set('sort', s);

    const qs = params.toString();
    navigate(qs ? `/listings?${qs}` : '/listings', { replace: true });
  };

  const clearAll = () => {
    setType('all');
    setSubType('all');
    setBrand('all');
    setPrice('all');
    setCity('all');
    setYear('all');
    setQuery('');
    setSort('featured');
    navigate('/listings', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader active="listings" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl">
        <div className="mb-gutter-md">
          <BackButton fallbackTo="/" />
        </div>

        {/* Page Header & Sort Bar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md mb-gutter-lg">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Used Vehicles in India
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
              {loading
                ? 'Loading listings...'
                : `Showing ${listings.length} verified listing${listings.length === 1 ? '' : 's'}`}
            </p>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[44px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-lg"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                filter_list
              </span>
              <span>Filters</span>
            </button>

            <select
              aria-label="Sort listings"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                syncUrl({ sort: e.target.value });
              }}
              className="min-h-[44px] px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="year-desc">Year: Newest First</option>
            </select>
          </div>
        </div>

        {/* Main Layout: Sidebar Filters + Vehicle Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Filter Sidebar */}
          <aside
            className={`${filtersOpen ? 'flex animate-slide-down' : 'hidden'} lg:flex lg:col-span-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex-col gap-gutter-lg`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-lg text-light-on-surface">Filters</h2>
              <button
                type="button"
                onClick={clearAll}
                className="font-label text-label-md text-light-primary hover:underline"
              >
                Clear all
              </button>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="filter-search" className="font-label text-label-md text-light-on-surface">
                Search Model or Keyword
              </label>
              <input
                id="filter-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  syncUrl({ q: e.target.value });
                }}
                placeholder="Creta, Classic 350, Petrol..."
                className="w-full min-h-[44px] px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              />
            </div>

            {/* Type Filter */}
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="filter-type" className="font-label text-label-md text-light-on-surface">
                Vehicle Type
              </label>
              <select
                id="filter-type"
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setSubType('all');
                  syncUrl({ type: e.target.value, subType: 'all' });
                }}
                className="w-full min-h-[44px] px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <option value="all">All (2W &amp; 4W)</option>
                <option value="2w">Two-Wheeler</option>
                <option value="4w">Four-Wheeler</option>
              </select>
            </div>

            {/* Brand Filter */}
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="filter-brand" className="font-label text-label-md text-light-on-surface">
                Brand
              </label>
              <select
                id="filter-brand"
                value={brand}
                onChange={(e) => {
                  setBrand(e.target.value);
                  syncUrl({ brand: e.target.value });
                }}
                className="w-full min-h-[44px] px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <option value="all">All Brands</option>
                {BRAND_OPTIONS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {/* Price Range Filter */}
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="filter-price" className="font-label text-label-md text-light-on-surface">
                Price Budget (₹)
              </label>
              <select
                id="filter-price"
                value={price}
                onChange={(e) => {
                  setPrice(e.target.value);
                  syncUrl({ price: e.target.value });
                }}
                className="w-full min-h-[44px] px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <option value="all">Any Budget</option>
                <option value="0-100000">Under ₹1,00,000</option>
                <option value="100000-500000">₹1,00,000 – ₹5,00,000</option>
                <option value="500000-1000000">₹5,00,000 – ₹10,00,000</option>
                <option value="1000000-99999999">Above ₹10,00,000</option>
              </select>
            </div>

            {/* City Filter */}
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="filter-city" className="font-label text-label-md text-light-on-surface">
                City
              </label>
              <select
                id="filter-city"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  syncUrl({ city: e.target.value });
                }}
                className="w-full min-h-[44px] px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <option value="all">All Cities</option>
                {CITY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Year Filter */}
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="filter-year" className="font-label text-label-md text-light-on-surface">
                Registration Year
              </label>
              <select
                id="filter-year"
                value={year}
                onChange={(e) => {
                  setYear(e.target.value);
                  syncUrl({ year: e.target.value });
                }}
                className="w-full min-h-[44px] px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <option value="all">Any Year</option>
                <option value="2023">2023 &amp; Newer</option>
                <option value="2021">2021 &amp; Newer</option>
                <option value="2019">2019 &amp; Newer</option>
              </select>
            </div>
          </aside>

          {/* Listings Grid */}
          <section className="lg:col-span-9">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-lg">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md h-72 animate-pulse"
                  />
                ))}
              </div>
            ) : listings.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-lg items-stretch">
                {listings.map((listing, idx) => (
                  <VehicleCard key={listing.id} listing={listing} variant="grid" index={idx} />
                ))}
              </div>
            ) : (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-headline-lg text-light-on-surface-variant"
                  aria-hidden="true"
                >
                  search_off
                </span>
                <h3 className="font-headline text-title-lg text-light-on-surface">
                  No vehicles match those filters
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Try widening your budget or clearing a filter to see more vehicles.
                </p>
                <button
                  type="button"
                  onClick={clearAll}
                  className="mt-gutter-xs px-gutter-md py-gutter-xs min-h-[40px] rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors"
                >
                  Clear Filters
                </button>
              </div>
            )}
          </section>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
