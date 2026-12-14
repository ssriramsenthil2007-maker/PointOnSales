import { useCallback, useEffect, useState } from 'react';
import { AppFooter } from '../components/AppFooter.tsx';
import { AppHeader } from '../components/AppHeader.tsx';
import { BackButton } from '../components/BackButton.tsx';
import { VehicleImage } from '../components/VehicleImage.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { Link, useRouter } from '../context/RouterContext.tsx';
import type { ListingStatus, VehicleListing } from '../types.ts';
import {
  exportListingsToExcel,
  parseListingsFromExcelFile,
} from '../utils/excel.ts';
import { formatINR, formatIndianDate, formatKm, getListingTitle } from '../utils/format.ts';

interface ListingCounts {
  all: number;
  active: number;
  pending: number;
  sold: number;
}

export function MyListingsPage() {
  const { user, authReady, apiFetch } = useAuth();
  const { navigate } = useRouter();

  const [statusFilter, setStatusFilter] = useState<'all' | ListingStatus>('all');
  const [listings, setListings] = useState<VehicleListing[]>([]);
  const [counts, setCounts] = useState<ListingCounts>({ all: 0, active: 0, pending: 0, sold: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importingExcel, setImportingExcel] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const fetchMyListings = useCallback(async () => {
    if (!user) {
      setListings([]);
      setCounts({ all: 0, active: 0, pending: 0, sold: 0 });
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ mine: 'true' });
      if (statusFilter !== 'all') params.set('status', statusFilter);
      const res = await apiFetch(`/api/listings?${params.toString()}`);
      const data = (await res.json()) as {
        listings?: VehicleListing[];
        counts?: ListingCounts;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not load your listings.');
      }
      setListings(data.listings || []);
      if (data.counts) setCounts(data.counts);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load listings.');
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter, apiFetch]);

  useEffect(() => {
    if (!authReady) return;
    fetchMyListings();
  }, [authReady, fetchMyListings]);

  const handleToggleSold = async (item: VehicleListing) => {
    setBusyId(item.id);
    setError('');
    try {
      const nextStatus: ListingStatus = item.status === 'sold' ? 'active' : 'sold';
      const res = await apiFetch(`/api/listings/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not update listing status.');
      }
      await fetchMyListings();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update listing.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError('');
    try {
      const res = await apiFetch(`/api/listings/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not delete listing.');
      }
      setConfirmDeleteId(null);
      await fetchMyListings();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete listing.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExcelExport = () => {
    setError('');
    setFeedback('');
    if (listings.length === 0) {
      setError('You do not have any listings in this view to export.');
      return;
    }
    exportListingsToExcel(listings);
    setFeedback(`Downloaded ${listings.length} listing${listings.length === 1 ? '' : 's'} as an Excel (.xlsx) file.`);
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;

    setImportingExcel(true);
    setError('');
    setFeedback('');
    try {
      const rows = await parseListingsFromExcelFile(file);
      if (rows.length === 0) {
        throw new Error(
          'No valid vehicle rows found. Make sure your Excel sheet includes Brand, Model, and Asking Price columns.'
        );
      }
      const res = await apiFetch('/api/listings/import', {
        method: 'POST',
        body: JSON.stringify({ listings: rows }),
      });
      const data = (await res.json()) as {
        createdCount?: number;
        updatedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not import Excel listings.');
      }
      await fetchMyListings();
      setFeedback(
        `Excel import complete: ${data.createdCount || 0} added, ${data.updatedCount || 0} updated.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to read Excel file.');
    } finally {
      setImportingExcel(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader active="my-listings" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl">
        <div className="mb-gutter-md">
          <BackButton fallbackTo="/" />
        </div>

        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md mb-gutter-lg">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">My Listings</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Manage your posted two-wheelers and four-wheelers, track buyer inquiries, and update status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            {user && (
              <>
                <button
                  type="button"
                  onClick={handleExcelExport}
                  disabled={listings.length === 0}
                  className="motion-btn inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[44px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:border-light-primary hover:text-light-primary disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-title-md text-success" aria-hidden="true">
                    download
                  </span>
                  <span>Download Excel (.xlsx)</span>
                </button>

                <label
                  className={`motion-btn inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[44px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-primary font-label text-label-md hover:border-light-primary cursor-pointer ${
                    importingExcel ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    upload_file
                  </span>
                  <span>{importingExcel ? 'Importing...' : 'Import from Excel'}</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    disabled={importingExcel}
                    onChange={handleExcelImport}
                    className="sr-only"
                  />
                </label>
              </>
            )}

            <Link
              to="/sell"
              className="motion-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[44px] rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                add
              </span>
              <span>Post New Vehicle</span>
            </Link>
          </div>
        </div>

        {!authReady ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl h-48 animate-pulse" />
        ) : !user ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col items-start gap-gutter-md max-w-xl">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Sign in to view your listings
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Log in with your PointOnSales account to add, edit, delete, or mark your vehicle listings as sold.
            </p>
            <button
              type="button"
              onClick={() => navigate('/auth?next=%2Fmy-listings')}
              className="min-h-[44px] px-gutter-xl py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change"
            >
              Login / Register
            </button>
          </div>
        ) : (
          <>
            {/* Status Filter Tabs */}
            <div className="flex flex-wrap items-center gap-gutter-sm mb-gutter-lg" role="tablist" aria-label="Listing status">
              {(
                [
                  { key: 'all', label: `All (${counts.all})` },
                  { key: 'active', label: `Active (${counts.active})` },
                  { key: 'pending', label: `Pending Review (${counts.pending})` },
                  { key: 'sold', label: `Sold (${counts.sold})` },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.key)}
                    className={
                      active
                        ? 'px-gutter-md py-gutter-xs min-h-[40px] rounded-full bg-light-primary text-light-on-primary font-label text-label-md'
                        : 'px-gutter-md py-gutter-xs min-h-[40px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-md'
                    }
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {feedback && (
              <div className="animate-slide-down mb-gutter-md p-gutter-md rounded bg-success-container text-on-success-container font-body text-body-md flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  check_circle
                </span>
                <span>{feedback}</span>
              </div>
            )}

            {error && (
              <div className="mb-gutter-md p-gutter-md rounded bg-light-error-container text-light-on-error-container font-body text-body-md">
                {error}
              </div>
            )}

            {/* Listings List */}
            {loading ? (
              <div className="flex flex-col gap-gutter-md">
                {[1, 2].map((n) => (
                  <div
                    key={n}
                    className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md h-32 animate-pulse"
                  />
                ))}
              </div>
            ) : listings.length === 0 ? (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant" aria-hidden="true">
                  directions_car
                </span>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  No listings in this view yet
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Post a two-wheeler or four-wheeler to start receiving buyer inquiries.
                </p>
                <Link
                  to="/sell"
                  className="mt-gutter-xs px-gutter-lg py-gutter-sm min-h-[44px] inline-flex items-center rounded bg-light-primary text-light-on-primary font-label text-label-lg"
                >
                  Post New Vehicle
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {listings.map((item, idx) => {
                  const title = getListingTitle(item);
                  const isBusy = busyId === item.id;
                  const isSold = item.status === 'sold';

                  return (
                    <article
                      key={item.id}
                      style={{ animationDelay: `${Math.min(idx, 6) * 45}ms` }}
                      className="group motion-box animate-card-enter bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md md:p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md hover:border-light-primary"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-md">
                        <div className="overflow-hidden rounded shrink-0">
                          <VehicleImage
                            src={item.photos[0]}
                            alt={title}
                            type={item.type}
                            className="w-full sm:w-36 h-28 object-cover motion-zoom-img group-hover:scale-105"
                          />
                        </div>
                        <div className="flex flex-col gap-gutter-xs">
                          <div className="flex flex-wrap items-center gap-gutter-sm">
                            {item.status === 'active' && (
                              <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md">
                                Active
                              </span>
                            )}
                            {item.status === 'pending' && (
                              <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-md">
                                Pending Review
                              </span>
                            )}
                            {item.status === 'sold' && (
                              <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-md">
                                Sold
                              </span>
                            )}
                            <span className="font-mono text-mono-sm text-light-on-surface-variant">
                              {item.code}
                            </span>
                          </div>

                          <h2 className="font-headline text-title-lg text-light-on-surface">
                            {title}
                          </h2>

                          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            {isSold && item.soldAt
                              ? `${item.city} • ${formatKm(item.kmDriven)} • Sold on ${formatIndianDate(item.soldAt)}`
                              : `${item.city} • ${formatKm(item.kmDriven)} • ${item.views} views • ${item.inquiriesCount} inquiries`}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between md:justify-end gap-gutter-md pt-gutter-sm md:pt-0 border-t md:border-t-0 border-light-outline-variant">
                        <span
                          className={
                            isSold
                              ? 'font-headline text-title-lg text-light-on-surface-variant tabular-nums'
                              : 'font-headline text-title-lg text-light-primary tabular-nums'
                          }
                        >
                          {formatINR(item.price)}
                        </span>

                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          <Link
                            to={`/vehicles/${item.id}`}
                            className="px-gutter-md py-gutter-xs min-h-[40px] inline-flex items-center rounded border border-light-outline-variant text-light-on-surface font-label text-label-md hover:border-light-primary"
                          >
                            {isSold ? 'View Archive' : 'View'}
                          </Link>

                          <Link
                            to={`/sell/${item.id}`}
                            className="px-gutter-md py-gutter-xs min-h-[40px] inline-flex items-center rounded border border-light-outline-variant text-light-on-surface font-label text-label-md hover:border-light-primary"
                          >
                            Edit
                          </Link>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleSold(item)}
                            className="px-gutter-md py-gutter-xs min-h-[40px] inline-flex items-center rounded bg-light-surface-container-low text-light-primary font-label text-label-md hover:bg-light-surface-container disabled:opacity-60"
                          >
                            {isSold ? 'Relist Active' : 'Mark as Sold'}
                          </button>

                          {confirmDeleteId === item.id ? (
                            <div className="flex items-center gap-gutter-xs">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDelete(item.id)}
                                className="px-gutter-sm py-gutter-xs min-h-[40px] inline-flex items-center rounded bg-light-error text-light-on-error font-label text-label-md"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-gutter-sm py-gutter-xs min-h-[40px] inline-flex items-center rounded border border-light-outline-variant text-light-on-surface-variant font-label text-label-md"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="px-gutter-sm py-gutter-xs min-h-[40px] inline-flex items-center rounded border border-light-outline-variant text-light-error font-label text-label-md hover:bg-light-error-container"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
