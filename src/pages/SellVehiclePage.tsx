import { useEffect, useState } from 'react';
import { AppFooter } from '../components/AppFooter.tsx';
import { AppHeader } from '../components/AppHeader.tsx';
import { BackButton } from '../components/BackButton.tsx';
import { VehicleImage } from '../components/VehicleImage.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { Link, useRouter } from '../context/RouterContext.tsx';
import type { FuelType, StoredRecord, VehicleListing, VehicleType } from '../types.ts';
import {
  BRAND_OPTIONS,
  CITY_OPTIONS,
  FUEL_OPTIONS,
  TRANSMISSION_OPTIONS,
  YEAR_OPTIONS,
  parseINRInput,
} from '../utils/format.ts';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function SellVehiclePage({ editId }: { editId?: string }) {
  const { user, authReady, apiFetch } = useAuth();
  const { navigate, searchParams } = useRouter();
  const isEditing = Boolean(editId);
  const fromRecordId = !isEditing ? searchParams.get('fromRecord') : null;

  const [vtype, setVtype] = useState<VehicleType>('4w');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [kmDriven, setKmDriven] = useState('');
  const [fuelType, setFuelType] = useState<FuelType>('Petrol');
  const [transmission, setTransmission] = useState('Manual');
  const [city, setCity] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [savedListingId, setSavedListingId] = useState('');

  useEffect(() => {
    if (!editId) return;
    let active = true;
    setLoadingInitial(true);
    fetch(`/api/listings/${encodeURIComponent(editId)}`)
      .then(async (res) => {
        const data = (await res.json()) as { listing?: VehicleListing; error?: string };
        if (!res.ok || !data.listing) {
          throw new Error(data.error || 'Vehicle listing not found.');
        }
        return data.listing;
      })
      .then((item) => {
        if (!active) return;
        setVtype(item.type);
        setBrand(item.brand);
        setModel(item.model);
        setYear(String(item.year));
        setKmDriven(String(item.kmDriven));
        setFuelType(item.fuelType);
        setTransmission(item.transmission);
        setCity(item.city);
        setPriceInput(item.price.toLocaleString('en-IN'));
        setDescription(item.description);
        setPhotos(item.photos || []);
        setLoadingInitial(false);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load listing for editing.');
          setLoadingInitial(false);
        }
      });

    return () => {
      active = false;
    };
  }, [editId]);

  useEffect(() => {
    if (!fromRecordId) return;
    let active = true;
    fetch('/api/records')
      .then((res) => (res.ok ? res.json() : { records: [] }))
      .then((data: { records?: StoredRecord[] }) => {
        if (!active) return;
        const rec = (data.records || []).find((r) => r.id === fromRecordId);
        if (!rec) return;
        setVtype(rec.vehicleType);
        setBrand(rec.brand);
        setModel(rec.model);
        setYear(String(rec.year));
        setCity(rec.city);
        if (rec.amount > 0) setPriceInput(rec.amount.toLocaleString('en-IN'));
        if (rec.notes) setDescription(rec.notes);
        if (rec.photos?.length) setPhotos(rec.photos);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fromRecordId]);

  const handlePhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;

    const remainingSlots = Math.max(0, 8 - photos.length);
    const selected = fileList.slice(0, remainingSlots);
    if (selected.length === 0) {
      setError('You can upload up to 8 photos per listing.');
      return;
    }

    setUploading(true);
    setError('');
    try {
      const uploadedUrls: string[] = [];
      for (const file of selected) {
        const dataUrl = await readFileAsDataUrl(file);
        const res = await apiFetch('/api/uploads', {
          method: 'POST',
          body: JSON.stringify({ dataUrl }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) {
          throw new Error(data.error || 'Could not upload photo.');
        }
        uploadedUrls.push(data.url);
      }
      setPhotos((prev) => [...prev, ...uploadedUrls].slice(0, 8));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedListingId('');

    const parsedPrice = parseINRInput(priceInput);
    if (parsedPrice < 5000) {
      setError('Please enter a realistic expected price in ₹ (minimum ₹5,000).');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        type: vtype,
        brand,
        model,
        year: Number(year),
        kmDriven: Number(kmDriven),
        fuelType,
        transmission,
        city,
        price: parsedPrice,
        description,
        photos,
      };

      const url = isEditing
        ? `/api/listings/${encodeURIComponent(editId!)}`
        : '/api/listings';
      const method = isEditing ? 'PATCH' : 'POST';

      const res = await apiFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { listing?: VehicleListing; error?: string };
      if (!res.ok || !data.listing) {
        throw new Error(data.error || 'Could not save listing.');
      }

      setSavedListingId(data.listing.id);
      if (!isEditing) {
        setBrand('');
        setModel('');
        setYear('');
        setKmDriven('');
        setPriceInput('');
        setDescription('');
        setPhotos([]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save vehicle listing.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader active="sell" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl">
        <div className="mb-gutter-md">
          <BackButton fallbackTo={isEditing ? '/my-listings' : '/'} />
        </div>

        <div className="mb-gutter-lg">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            {isEditing ? 'Edit Vehicle Listing' : 'Sell Your Vehicle'}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Reach thousands of verified buyers across India with zero listing fees.
          </p>
        </div>

        {!authReady || loadingInitial ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl h-80 animate-pulse" />
        ) : !user ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl flex flex-col items-start gap-gutter-md max-w-xl">
            <div className="w-12 h-12 rounded-md bg-light-surface-container flex items-center justify-center text-light-primary">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                person
              </span>
            </div>
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Sign in to list your vehicle
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-xs">
                Create an account or sign in with your mobile number so buyers can reach you and you can edit or mark your listing as sold anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/auth?next=${encodeURIComponent(editId ? `/sell/${editId}` : '/sell')}`)}
              className="min-h-[44px] px-gutter-xl py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change"
            >
              Login / Register to Continue
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
            {/* Sell Form */}
            <form
              onSubmit={handleSubmit}
              className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg"
            >
              {error && (
                <div className="p-gutter-md rounded bg-light-error-container text-light-on-error-container font-body text-body-md">
                  {error}
                </div>
              )}

              {/* Vehicle Type Selector */}
              <div className="flex flex-col gap-gutter-sm">
                <span className="font-label text-label-md text-light-on-surface">
                  Vehicle Category
                </span>
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => setVtype('4w')}
                    className={
                      vtype === '4w'
                        ? 'motion-box min-h-[48px] px-gutter-md py-gutter-sm rounded border-2 border-light-primary bg-light-surface-container-low text-light-primary font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm'
                        : 'motion-box min-h-[48px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm hover:border-light-primary'
                    }
                  >
                    <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                      directions_car
                    </span>
                    <span>Four-Wheeler</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVtype('2w')}
                    className={
                      vtype === '2w'
                        ? 'motion-box min-h-[48px] px-gutter-md py-gutter-sm rounded border-2 border-light-primary bg-light-surface-container-low text-light-primary font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm'
                        : 'motion-box min-h-[48px] px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant font-label text-label-lg inline-flex items-center justify-center gap-gutter-sm hover:border-light-primary'
                    }
                  >
                    <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                      two_wheeler
                    </span>
                    <span>Two-Wheeler</span>
                  </button>
                </div>
              </div>

              {/* Core Vehicle Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">Brand</span>
                  <select
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    <option value="">Select Brand</option>
                    {BRAND_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Model &amp; Variant
                  </span>
                  <input
                    type="text"
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="e.g. Creta SX, Classic 350"
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Manufacturing Year
                  </span>
                  <select
                    required
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    <option value="">Select Year</option>
                    {YEAR_OPTIONS.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Kilometers Driven
                  </span>
                  <input
                    type="number"
                    required
                    min={0}
                    inputMode="numeric"
                    value={kmDriven}
                    onChange={(e) => setKmDriven(e.target.value)}
                    placeholder="e.g. 18400"
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">Fuel Type</span>
                  <select
                    required
                    value={fuelType}
                    onChange={(e) => setFuelType(e.target.value as FuelType)}
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    {FUEL_OPTIONS.map((fuel) => (
                      <option key={fuel} value={fuel}>
                        {fuel}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Transmission
                  </span>
                  <select
                    required
                    value={transmission}
                    onChange={(e) => setTransmission(e.target.value)}
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    {TRANSMISSION_OPTIONS.map((tr) => (
                      <option key={tr} value={tr}>
                        {tr}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">City</span>
                  <select
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  >
                    <option value="">Select City</option>
                    {CITY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Expected Price (₹)
                  </span>
                  <input
                    type="text"
                    required
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    placeholder="e.g. 6,45,000"
                    className="w-full min-h-[44px] px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                  />
                </label>
              </div>

              {/* Photo Upload */}
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Upload Vehicle Photos
                </span>
                <label className="motion-box border-2 border-dashed border-light-outline-variant rounded-md p-gutter-xl bg-light-surface-container-low flex flex-col items-center justify-center gap-gutter-xs cursor-pointer hover:border-light-primary">
                  <span className="material-symbols-outlined text-headline-md text-light-primary" aria-hidden="true">
                    photo_camera
                  </span>
                  <span className="font-label text-label-lg text-light-on-surface">
                    {uploading ? 'Uploading photos...' : 'Click to upload up to 8 photos'}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Front, rear, side profiles, odometer &amp; interior (JPG, PNG)
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading || photos.length >= 8}
                    onChange={handlePhotoFiles}
                    className="sr-only"
                  />
                </label>

                {photos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm pt-gutter-sm">
                    {photos.map((url, idx) => (
                      <div
                        key={`${url}-${idx}`}
                        className="relative rounded overflow-hidden border border-light-outline-variant bg-light-surface-container"
                      >
                        <VehicleImage
                          src={url}
                          alt={`Uploaded vehicle photo ${idx + 1}`}
                          type={vtype}
                          className="w-full h-24 object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          aria-label="Remove photo"
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex items-center justify-center hover:bg-light-error-container"
                        >
                          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                            close
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Description */}
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Vehicle Description
                </span>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Mention service history, insurance validity, accessories, or reason for selling..."
                  className="w-full px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Your listing goes live after a quick RC &amp; photo check.
                </p>
                <button
                  type="submit"
                  disabled={submitting || uploading}
                  className="motion-btn min-h-[44px] px-gutter-xl py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
                >
                  {submitting
                    ? isEditing
                      ? 'Saving...'
                      : 'Publishing...'
                    : isEditing
                      ? 'Save Changes'
                      : 'Publish Vehicle Listing'}
                </button>
              </div>

              {savedListingId && (
                <div className="animate-slide-down p-gutter-md rounded bg-success-container text-on-success-container flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    check_circle
                  </span>
                  <p className="font-body text-body-md">
                    {isEditing ? 'Listing updated! ' : 'Listing published! '}
                    You can manage it anytime in{' '}
                    <Link to="/my-listings" className="underline font-semibold">
                      My Listings
                    </Link>
                    {' or '}
                    <Link to={`/vehicles/${savedListingId}`} className="underline font-semibold">
                      View Listing
                    </Link>
                    .
                  </p>
                </div>
              )}
            </form>

            {/* Listing Tips Aside */}
            <aside className="lg:col-span-4 flex flex-col gap-gutter-md">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  Tips for a Faster Sale
                </h2>
                <ul className="flex flex-col gap-gutter-sm font-body text-body-md text-light-on-surface-variant">
                  <li className="flex items-start gap-gutter-sm">
                    <span className="material-symbols-outlined text-light-primary text-title-md mt-0.5" aria-hidden="true">
                      check_circle
                    </span>
                    <span>Shoot photos in bright daylight showing all four sides clearly.</span>
                  </li>
                  <li className="flex items-start gap-gutter-sm">
                    <span className="material-symbols-outlined text-light-primary text-title-md mt-0.5" aria-hidden="true">
                      check_circle
                    </span>
                    <span>Include an odometer photo and mention RC &amp; insurance validity.</span>
                  </li>
                  <li className="flex items-start gap-gutter-sm">
                    <span className="material-symbols-outlined text-light-primary text-title-md mt-0.5" aria-hidden="true">
                      check_circle
                    </span>
                    <span>Price competitively in ₹ based on year, variant, and city demand.</span>
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
