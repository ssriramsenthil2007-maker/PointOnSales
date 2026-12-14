import { useEffect, useState } from 'react';
import { AppFooter } from '../components/AppFooter.tsx';
import { AppHeader } from '../components/AppHeader.tsx';
import { BackButton } from '../components/BackButton.tsx';
import { VehicleImage } from '../components/VehicleImage.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { Link } from '../context/RouterContext.tsx';
import type { VehicleListing } from '../types.ts';
import { estimateEmi, formatINR, formatKm, getListingTitle } from '../utils/format.ts';

export function VehicleDetailsPage({ id }: { id: string }) {
  const { user } = useAuth();
  const [listing, setListing] = useState<VehicleListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [showPhone, setShowPhone] = useState(false);

  const [buyerName, setBuyerName] = useState(user?.fullName || '');
  const [buyerPhone, setBuyerPhone] = useState(user?.mobile?.replace(/^\+91\s*/, '') || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiryError, setInquiryError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/listings/${encodeURIComponent(id)}`)
      .then(async (res) => {
        const data = (await res.json()) as { listing?: VehicleListing; error?: string };
        if (!res.ok || !data.listing) {
          throw new Error(data.error || 'Vehicle listing not found.');
        }
        return data.listing;
      })
      .then((item) => {
        if (active) {
          setListing(item);
          setSelectedPhotoIdx(0);
          const firstName = item.sellerName.split(' ')[0] || 'Seller';
          setMessage(
            `Hi ${firstName}, I am interested in your ${getListingTitle(item)}. Is it available for a test drive this weekend?`
          );
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load listing.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (user && !buyerName) {
      setBuyerName(user.fullName);
    }
    if (user && !buyerPhone) {
      setBuyerPhone(user.mobile.replace(/^\+91\s*/, ''));
    }
  }, [user, buyerName, buyerPhone]);

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listing) return;
    setSubmitting(true);
    setInquiryError('');
    try {
      const res = await fetch(`/api/listings/${encodeURIComponent(listing.id)}/inquiry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ buyerName, buyerPhone, message }),
      });
      const data = (await res.json()) as { listing?: VehicleListing; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not send inquiry.');
      }
      if (data.listing) {
        setListing(data.listing);
      }
      setInquirySent(true);
    } catch (err: unknown) {
      setInquiryError(err instanceof Error ? err.message : 'Could not send inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <AppHeader active="listings" />
        <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-lg py-gutter-lg">
          <div className="h-96 bg-light-surface-container-lowest border border-light-outline-variant rounded-md animate-pulse" />
        </main>
        <AppFooter />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
        <AppHeader active="listings" />
        <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-headline-lg text-light-error" aria-hidden="true">
              error
            </span>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              {error || 'Listing not found'}
            </h1>
            <div className="mt-gutter-sm flex flex-wrap items-center justify-center gap-gutter-sm">
              <BackButton fallbackTo="/listings" />
              <Link
                to="/listings"
                className="motion-btn px-gutter-lg py-gutter-sm min-h-[40px] inline-flex items-center rounded bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Browse All Vehicles
              </Link>
            </div>
          </div>
        </main>
        <AppFooter />
      </div>
    );
  }

  const title = getListingTitle(listing);
  const photos = listing.photos.length > 0 ? listing.photos : [''];
  const activePhoto = photos[selectedPhotoIdx] || photos[0];
  const sellerFirstName = listing.sellerName.split(' ')[0] || 'Seller';

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader active="listings" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-lg py-gutter-lg">
        {/* Back Button & Breadcrumb */}
        <div className="flex flex-wrap items-center gap-gutter-md mb-gutter-lg">
          <BackButton fallbackTo="/listings" />
          <nav aria-label="Breadcrumb" className="flex items-center gap-gutter-xs text-body-sm text-light-on-surface-variant">
            <Link to="/" className="hover:text-light-primary">
              Home
            </Link>
            <span>/</span>
            <Link to="/listings" className="hover:text-light-primary">
              Listings
            </Link>
            <span>/</span>
            <span className="text-light-on-surface">{title}</span>
          </nav>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          {/* Left Column: Photos & Specs */}
          <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
            {/* Photo Gallery */}
            <section
              aria-label="Vehicle photos"
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md"
            >
              <div className="group relative rounded overflow-hidden bg-light-surface-container">
                <div key={activePhoto} className="animate-photo-swap">
                  <VehicleImage
                    src={activePhoto}
                    alt={`${title} view`}
                    type={listing.type}
                    className="w-full h-72 sm:h-96 object-cover motion-zoom-img group-hover:scale-[1.03]"
                  />
                </div>
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Previous photo"
                      onClick={() =>
                        setSelectedPhotoIdx((prev) => (prev - 1 + photos.length) % photos.length)
                      }
                      className="motion-btn absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-light-surface-container-lowest/90 border border-light-outline-variant text-light-on-surface flex items-center justify-center hover:border-light-primary"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        chevron_left
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label="Next photo"
                      onClick={() => setSelectedPhotoIdx((prev) => (prev + 1) % photos.length)}
                      className="motion-btn absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-light-surface-container-lowest/90 border border-light-outline-variant text-light-on-surface flex items-center justify-center hover:border-light-primary"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        chevron_right
                      </span>
                    </button>
                  </>
                )}
                {listing.verified ? (
                  <span className="absolute top-3 left-3 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md">
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      verified
                    </span>
                    140-Point Inspected
                  </span>
                ) : listing.status === 'sold' ? (
                  <span className="absolute top-3 left-3 inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-md">
                    Sold
                  </span>
                ) : null}
              </div>

              {photos.length > 1 && (
                <div className="grid grid-cols-4 gap-gutter-sm">
                  {photos.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      onClick={() => setSelectedPhotoIdx(idx)}
                      className={
                        idx === selectedPhotoIdx
                          ? 'group motion-box rounded overflow-hidden border-2 border-light-primary scale-[1.02] focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary'
                          : 'group motion-box rounded overflow-hidden border border-light-outline-variant hover:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary'
                      }
                    >
                      <VehicleImage
                        src={src}
                        alt={`${title} thumbnail ${idx + 1}`}
                        type={listing.type}
                        className="w-full h-16 sm:h-20 object-cover motion-zoom-img group-hover:scale-105"
                      />
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Key Specifications */}
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Vehicle Specifications
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md">
                <div className="motion-box cursor-pointer p-gutter-md rounded bg-light-surface-container-low border border-transparent hover:border-light-primary/40">
                  <p className="font-body text-body-sm text-light-on-surface-variant">Registration Year</p>
                  <p className="font-headline text-title-md text-light-on-surface tabular-nums">
                    {listing.year}
                  </p>
                </div>
                <div className="motion-box cursor-pointer p-gutter-md rounded bg-light-surface-container-low border border-transparent hover:border-light-primary/40">
                  <p className="font-body text-body-sm text-light-on-surface-variant">Kilometers Driven</p>
                  <p className="font-headline text-title-md text-light-on-surface tabular-nums">
                    {formatKm(listing.kmDriven)}
                  </p>
                </div>
                <div className="motion-box cursor-pointer p-gutter-md rounded bg-light-surface-container-low border border-transparent hover:border-light-primary/40">
                  <p className="font-body text-body-sm text-light-on-surface-variant">Fuel Type</p>
                  <p className="font-headline text-title-md text-light-on-surface">
                    {listing.fuelType}
                  </p>
                </div>
                <div className="motion-box cursor-pointer p-gutter-md rounded bg-light-surface-container-low border border-transparent hover:border-light-primary/40">
                  <p className="font-body text-body-sm text-light-on-surface-variant">Transmission</p>
                  <p className="font-headline text-title-md text-light-on-surface">
                    {listing.transmission}
                  </p>
                </div>
                <div className="motion-box cursor-pointer p-gutter-md rounded bg-light-surface-container-low border border-transparent hover:border-light-primary/40">
                  <p className="font-body text-body-sm text-light-on-surface-variant">Ownership</p>
                  <p className="font-headline text-title-md text-light-on-surface">
                    {listing.ownership}
                  </p>
                </div>
                <div className="motion-box cursor-pointer p-gutter-md rounded bg-light-surface-container-low border border-transparent hover:border-light-primary/40">
                  <p className="font-body text-body-sm text-light-on-surface-variant">RTO Location</p>
                  <p className="font-mono text-mono-sm text-light-on-surface">
                    {listing.rtoLocation}
                  </p>
                </div>
              </div>

              <div className="pt-gutter-sm border-t border-light-outline-variant">
                <h3 className="font-headline text-title-md text-light-on-surface mb-gutter-xs">
                  Seller Notes
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
                  {listing.description}
                </p>
              </div>
            </section>
          </div>

          {/* Right Column: Price & Contact Seller */}
          <aside id="contact-seller" className="lg:col-span-5 flex flex-col gap-gutter-lg">
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">
                    ID: {listing.code}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {listing.type === '4w' ? 'Four-Wheeler' : 'Two-Wheeler'}
                  </span>
                </div>
                <h1 className="font-headline text-headline-md text-light-on-surface">{title}</h1>
                <p className="font-body text-body-sm text-light-on-surface-variant flex items-center gap-gutter-xs">
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    location_on
                  </span>
                  {listing.locality}
                </p>
              </div>

              <div className="motion-box cursor-pointer p-gutter-md rounded bg-light-surface-container-low border border-transparent hover:border-light-primary/40 flex items-baseline justify-between gap-gutter-sm">
                <div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">Asking Price</p>
                  <p className="font-headline text-headline-lg text-light-primary tabular-nums">
                    {formatINR(listing.price)}
                  </p>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  EMI from {formatINR(estimateEmi(listing.price))}/mo
                </p>
              </div>

              {/* Seller Summary */}
              <div className="flex items-center justify-between gap-gutter-md py-gutter-sm border-y border-light-outline-variant">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-10 h-10 rounded-full bg-light-surface-container flex items-center justify-center text-light-primary font-headline text-title-md">
                    {listing.sellerInitials}
                  </span>
                  <div>
                    <p className="font-headline text-title-md text-light-on-surface">
                      {listing.sellerName}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Verified Individual Seller
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPhone((prev) => !prev)}
                  className="px-gutter-md py-gutter-xs min-h-[40px] rounded border border-light-primary text-light-primary font-label text-label-md hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  {showPhone ? 'Number Shown' : 'Show Phone'}
                </button>
              </div>

              {showPhone && (
                <div className="animate-slide-down p-gutter-sm rounded bg-success-container text-on-success-container flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-lg tabular-nums">{listing.sellerPhone}</span>
                  <span className="font-body text-body-sm">Available 9 AM – 8 PM</span>
                </div>
              )}

              {/* Contact Seller Form */}
              <form onSubmit={handleInquirySubmit} className="flex flex-col gap-gutter-md">
                <h2 className="font-headline text-title-lg text-light-on-surface">Contact Seller</h2>

                {inquiryError && (
                  <div className="p-gutter-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
                    {inquiryError}
                  </div>
                )}

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">Your Name</span>
                  <input
                    type="text"
                    required
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Enter your full name"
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
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">Message</span>
                  <textarea
                    rows={3}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="motion-btn w-full min-h-[44px] inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    send
                  </span>
                  <span>{submitting ? 'Sending...' : 'Send Inquiry to Seller'}</span>
                </button>
              </form>

              {inquirySent && (
                <div className="animate-slide-down p-gutter-md rounded bg-success-container text-on-success-container flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    check_circle
                  </span>
                  <p className="font-body text-body-md">
                    Inquiry sent! {sellerFirstName} will receive your contact details shortly.
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
