import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppFooter } from '../components/AppFooter.tsx';
import { AppHeader } from '../components/AppHeader.tsx';
import { BackButton } from '../components/BackButton.tsx';
import { NetProfitChart } from '../components/NetProfitChart.tsx';
import { VehicleImage } from '../components/VehicleImage.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import type { RecordEntryType, StoredRecord, VehicleType } from '../types.ts';
import {
  BRAND_OPTIONS,
  CITY_OPTIONS,
  YEAR_OPTIONS,
  formatINR,
  formatIndianDate,
  parseINRInput,
} from '../utils/format.ts';
import {
  exportRecordsToExcel,
  parseRecordsFromExcelFile,
} from '../utils/excel.ts';

type RecordsViewMode = 'cards' | 'table';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function formatSignedINR(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded > 0) return `+${formatINR(rounded)}`;
  if (rounded < 0) return `-${formatINR(Math.abs(rounded))}`;
  return formatINR(0);
}

function getRecordPricing(rec: StoredRecord) {
  const vehiclePrice = rec.vehiclePrice ?? rec.amount ?? 0;
  const soldPrice = rec.soldPrice ?? rec.amount ?? 0;
  const netProfit = rec.netProfit ?? soldPrice - vehiclePrice;
  return { vehiclePrice, soldPrice, netProfit };
}

function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value?: string;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-[100px_1fr] gap-gutter-sm items-baseline text-body-sm py-0.5">
      <span className="font-body text-light-on-surface-variant">{label}</span>
      <span
        className={`font-body text-light-on-surface break-words ${
          mono ? 'tabular-nums font-label' : ''
        }`}
      >
        {value?.trim() ? value : '—'}
      </span>
    </div>
  );
}

export function RecordsPage() {
  const { user, apiFetch } = useAuth();
  const { navigate } = useRouter();
  const formPanelRef = useRef<HTMLElement | null>(null);

  const [allRecords, setAllRecords] = useState<StoredRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | RecordEntryType>('all');
  const [viewMode, setViewMode] = useState<RecordsViewMode>('cards');
  const [showChart, setShowChart] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [loading, setLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<StoredRecord | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [recordType, setRecordType] = useState<RecordEntryType>('sale');
  const [referenceNo, setReferenceNo] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('4w');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2023');
  const [city, setCity] = useState('Chennai');
  const [saleDate, setSaleDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vehiclePriceInput, setVehiclePriceInput] = useState('');
  const [soldPriceInput, setSoldPriceInput] = useState('');

  // Buyer Information
  const [buyerName, setBuyerName] = useState('');
  const [buyerFatherName, setBuyerFatherName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [buyerLandmark, setBuyerLandmark] = useState('');

  // Seller Information
  const [sellerName, setSellerName] = useState('');
  const [sellerFatherName, setSellerFatherName] = useState('');
  const [sellerPhone, setSellerPhone] = useState('');
  const [sellerAddress, setSellerAddress] = useState('');
  const [sellerLandmark, setSellerLandmark] = useState('');

  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importingExcel, setImportingExcel] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/records');
      const data = (await res.json()) as { records?: StoredRecord[] };
      setAllRecords(data.records || []);
    } catch {
      // preserve current list on transient failure
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const summary = useMemo(() => {
    let salesCount = 0;
    let vehicleDetailsCount = 0;
    let totalVehiclePrice = 0;
    let totalSoldPrice = 0;
    let totalNetProfit = 0;
    for (const r of allRecords) {
      if (r.recordType === 'sale') {
        salesCount += 1;
      } else {
        vehicleDetailsCount += 1;
      }
      const { vehiclePrice, soldPrice, netProfit } = getRecordPricing(r);
      totalVehiclePrice += vehiclePrice;
      totalSoldPrice += soldPrice;
      totalNetProfit += netProfit;
    }
    return {
      total: allRecords.length,
      salesCount,
      vehicleDetailsCount,
      totalVehiclePrice,
      totalSoldPrice,
      totalNetProfit,
    };
  }, [allRecords]);

  const liveVehiclePrice = useMemo(() => parseINRInput(vehiclePriceInput), [vehiclePriceInput]);
  const liveSoldPrice = useMemo(() => parseINRInput(soldPriceInput), [soldPriceInput]);
  const liveNetProfit = liveSoldPrice - liveVehiclePrice;

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    return allRecords.filter((rec) => {
      if (typeFilter !== 'all' && rec.recordType !== typeFilter) return false;
      if (terms.length === 0) return true;
      const { vehiclePrice, soldPrice, netProfit } = getRecordPricing(rec);
      const hay = [
        rec.referenceNo,
        rec.year,
        rec.brand,
        rec.model,
        rec.vehicleType,
        rec.customerName,
        rec.customerPhone,
        rec.buyerName,
        rec.buyerFatherName,
        rec.buyerAddress,
        rec.buyerPhone,
        rec.buyerLandmark,
        rec.sellerName,
        rec.sellerFatherName,
        rec.sellerAddress,
        rec.sellerPhone,
        rec.sellerLandmark,
        vehiclePrice,
        soldPrice,
        netProfit,
        rec.city,
        rec.saleDate,
        rec.notes,
      ]
        .filter((v) => v !== undefined && v !== null && v !== '')
        .join(' ')
        .toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }, [allRecords, searchQuery, typeFilter]);

  const typingMatches = useMemo(() => {
    if (editingId) return [];
    const probe = `${referenceNo} ${model} ${buyerName} ${sellerName} ${buyerPhone} ${sellerPhone}`
      .trim()
      .toLowerCase();
    if (probe.length < 2) return [];
    const terms = probe.split(/\s+/).filter((t) => t.length >= 2);
    if (terms.length === 0) return [];
    return allRecords
      .filter((rec) => {
        const hay = `${rec.referenceNo} ${rec.brand} ${rec.model} ${rec.customerName} ${rec.buyerName || ''} ${rec.buyerFatherName || ''} ${rec.buyerPhone || ''} ${rec.buyerLandmark || ''} ${rec.sellerName || ''} ${rec.sellerPhone || ''}`.toLowerCase();
        return terms.some((t) => hay.includes(t));
      })
      .slice(0, 3);
  }, [allRecords, referenceNo, model, buyerName, sellerName, buyerPhone, sellerPhone, editingId]);

  const resetForm = (closeAfter = false) => {
    setEditingId(null);
    setRecordType('sale');
    setReferenceNo('');
    setVehicleType('4w');
    setBrand('');
    setModel('');
    setYear('2023');
    setCity('Chennai');
    setSaleDate(new Date().toISOString().slice(0, 10));
    setVehiclePriceInput('');
    setSoldPriceInput('');
    setBuyerName('');
    setBuyerFatherName('');
    setBuyerPhone('');
    setBuyerAddress('');
    setBuyerLandmark('');
    setSellerName('');
    setSellerFatherName('');
    setSellerPhone('');
    setSellerAddress('');
    setSellerLandmark('');
    setNotes('');
    setPhotos([]);
    setError('');
    if (closeAfter) {
      setShowForm(false);
    }
  };

  const openNewForm = () => {
    resetForm(false);
    setFeedback('');
    setShowForm(true);
    setTimeout(() => {
      formPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const loadRecordIntoForm = (rec: StoredRecord) => {
    const { vehiclePrice, soldPrice } = getRecordPricing(rec);
    setEditingId(rec.id);
    setRecordType(rec.recordType);
    setReferenceNo(rec.referenceNo);
    setVehicleType(rec.vehicleType);
    setBrand(rec.brand);
    setModel(rec.model);
    setYear(String(rec.year));
    setCity(rec.city);
    setSaleDate(rec.saleDate);
    setVehiclePriceInput(vehiclePrice > 0 ? vehiclePrice.toLocaleString('en-IN') : '');
    setSoldPriceInput(soldPrice > 0 ? soldPrice.toLocaleString('en-IN') : '');
    setBuyerName(rec.buyerName || rec.customerName || '');
    setBuyerFatherName(rec.buyerFatherName || '');
    setBuyerPhone(rec.buyerPhone || rec.customerPhone || '');
    setBuyerAddress(rec.buyerAddress || '');
    setBuyerLandmark(rec.buyerLandmark || '');
    setSellerName(rec.sellerName || '');
    setSellerFatherName(rec.sellerFatherName || '');
    setSellerPhone(rec.sellerPhone || '');
    setSellerAddress(rec.sellerAddress || '');
    setSellerLandmark(rec.sellerLandmark || '');
    setNotes(rec.notes);
    setPhotos(rec.photos || []);
    setSelectedRecord(null);
    setFeedback('');
    setError('');
    setShowForm(true);
    setTimeout(() => {
      formPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remaining = Math.max(0, 4 - photos.length);
    const selected = files.slice(0, remaining);
    if (selected.length === 0) {
      setError('You can attach up to 4 photos per record.');
      return;
    }

    setUploading(true);
    setError('');
    try {
      const urls: string[] = [];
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
        urls.push(data.url);
      }
      setPhotos((prev) => [...prev, ...urls].slice(0, 4));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    const vehiclePrice = parseINRInput(vehiclePriceInput);
    const soldPrice = parseINRInput(soldPriceInput);
    const resolvedCustomerName = buyerName.trim() || sellerName.trim();
    const resolvedCustomerPhone = buyerPhone.trim() || sellerPhone.trim();

    if (resolvedCustomerName.length < 2) {
      setError('Please enter at least Buyer Name or Seller Name.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        recordType,
        referenceNo,
        vehicleType,
        brand,
        model,
        year: Number(year),
        customerName: resolvedCustomerName,
        customerPhone: resolvedCustomerPhone,
        buyerName,
        buyerFatherName,
        buyerAddress,
        buyerPhone,
        buyerLandmark,
        sellerName,
        sellerFatherName,
        sellerAddress,
        sellerPhone,
        sellerLandmark,
        vehiclePrice,
        soldPrice,
        amount: soldPrice > 0 ? soldPrice : vehiclePrice,
        city,
        saleDate,
        notes,
        photos,
      };

      const url = editingId ? `/api/records/${encodeURIComponent(editingId)}` : '/api/records';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await apiFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { record?: StoredRecord; error?: string };
      if (!res.ok || !data.record) {
        throw new Error(data.error || 'Could not save record.');
      }

      await fetchRecords();
      setFeedback(
        editingId
          ? `Updated record ${data.record.referenceNo}.`
          : `Saved ${data.record.referenceNo} with Buyer, Seller & Net Profit details.`
      );
      resetForm(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError('');
    setFeedback('');
    try {
      const res = await apiFetch(`/api/records/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not delete record.');
      }
      setConfirmDeleteId(null);
      if (selectedRecord?.id === id) setSelectedRecord(null);
      if (editingId === id) resetForm(true);
      await fetchRecords();
      setFeedback('Record deleted from storage.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete record.');
    }
  };

  const handleExcelExport = () => {
    setError('');
    const listToExport = filteredRecords.length > 0 ? filteredRecords : allRecords;
    if (listToExport.length === 0) {
      setError('There are no saved records to export yet.');
      return;
    }
    exportRecordsToExcel(listToExport);
    setFeedback(
      `Downloaded ${listToExport.length} record${listToExport.length === 1 ? '' : 's'} as an Excel (.xlsx) file.`
    );
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!user) {
      navigate('/auth?next=%2Frecords');
      return;
    }

    setImportingExcel(true);
    setError('');
    setFeedback('');
    try {
      const rows = await parseRecordsFromExcelFile(file);
      if (rows.length === 0) {
        throw new Error(
          'No valid rows found. Make sure your Excel sheet has Reg/Invoice No., Brand, Model, and Buyer Name or Seller Name columns.'
        );
      }

      const res = await apiFetch('/api/records/import', {
        method: 'POST',
        body: JSON.stringify({ records: rows }),
      });
      const data = (await res.json()) as {
        createdCount?: number;
        updatedCount?: number;
        skippedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not import Excel records.');
      }

      await fetchRecords();
      const added = data.createdCount || 0;
      const updated = data.updatedCount || 0;
      setFeedback(`Excel import complete: ${added} added, ${updated} updated.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to read Excel file.');
    } finally {
      setImportingExcel(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface">
      <AppHeader active="records" />

      <main className="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-gutter-lg py-gutter-xl">
        <div className="mb-gutter-md">
          <BackButton fallbackTo="/" />
        </div>

        {/* Clean Top Header & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md mb-gutter-lg">
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Saved Records &amp; Past Sales Storage
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Organized ledger of vehicle deals, Buyer &amp; Seller information, pricing, and Net Profit.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => (showForm ? resetForm(true) : openNewForm())}
              className="motion-btn inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[42px] rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {showForm ? 'close' : 'add'}
              </span>
              <span>{showForm ? 'Close Form' : 'Add New Record'}</span>
            </button>

            <button
              type="button"
              onClick={handleExcelExport}
              disabled={allRecords.length === 0}
              className="motion-btn inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[42px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:border-light-primary hover:text-light-primary disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-title-md text-success" aria-hidden="true">
                download
              </span>
              <span>Download Excel</span>
            </button>

            <label
              onClick={(e) => {
                if (!user) {
                  e.preventDefault();
                  navigate('/auth?next=%2Frecords');
                }
              }}
              className={`motion-btn inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[42px] rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:border-light-primary hover:text-light-primary cursor-pointer ${
                importingExcel ? 'opacity-60 pointer-events-none' : ''
              }`}
            >
              <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                upload_file
              </span>
              <span>{importingExcel ? 'Importing...' : 'Import Excel'}</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                disabled={importingExcel}
                onChange={handleExcelImport}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {/* Global Feedback / Error Banners */}
        {error && !showForm && (
          <div className="mb-gutter-md p-gutter-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
            {error}
          </div>
        )}
        {feedback && !showForm && (
          <div className="animate-slide-down mb-gutter-md p-gutter-sm rounded bg-success-container text-on-success-container font-body text-body-sm flex items-center gap-gutter-xs">
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              check_circle
            </span>
            <span>{feedback}</span>
          </div>
        )}

        {/* 4-Card KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md mb-gutter-lg">
          <div className="motion-box bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
            <p className="font-body text-body-sm text-light-on-surface-variant">Total Stored Records</p>
            <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-1">
              {summary.total}
            </p>
          </div>
          <div className="motion-box bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
            <p className="font-body text-body-sm text-light-on-surface-variant">Total Vehicle Price</p>
            <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-1">
              {formatINR(summary.totalVehiclePrice)}
            </p>
          </div>
          <div className="motion-box bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
            <p className="font-body text-body-sm text-light-on-surface-variant">Total Sold On Price</p>
            <p className="font-headline text-headline-md text-light-primary tabular-nums mt-1">
              {formatINR(summary.totalSoldPrice)}
            </p>
          </div>
          <div className="motion-box bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
            <p className="font-body text-body-sm text-light-on-surface-variant">Total Net Profit</p>
            <p
              className={`font-headline text-headline-md tabular-nums mt-1 ${
                summary.totalNetProfit >= 0 ? 'text-success' : 'text-light-error'
              }`}
            >
              {formatSignedINR(summary.totalNetProfit)}
            </p>
          </div>
        </div>

        {/* Neat 3-Column Expandable Entry / Edit Form */}
        {showForm && (
          <section
            ref={formPanelRef}
            aria-label={editingId ? 'Edit Saved Record' : 'Add New Record'}
            className="animate-slide-down bg-light-surface-container-lowest border border-light-primary/40 rounded-md p-gutter-lg mb-gutter-xl flex flex-col gap-gutter-md shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface">
                  {editingId ? `Edit Saved Record — ${referenceNo}` : 'Enter New Saved Record'}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Fill in Vehicle Pricing, Buyer Information, and Seller Information in the three columns below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => resetForm(true)}
                className="px-gutter-sm py-1.5 rounded border border-light-outline-variant font-label text-label-md text-light-on-surface-variant hover:border-light-primary hover:text-light-primary"
              >
                Cancel
              </button>
            </div>

            {!user && (
              <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Sign in to add new records, attach photos, or update stored sales.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/auth?next=%2Frecords')}
                  className="px-gutter-md py-gutter-xs min-h-[38px] rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
                >
                  Login / Register to Save
                </button>
              </div>
            )}

            {error && (
              <div className="p-gutter-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md items-start">
                {/* Column 1: Vehicle Details & Pricing */}
                <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <h3 className="font-headline text-title-md text-light-on-surface">
                      1. Vehicle &amp; Pricing
                    </h3>
                    <div className="inline-flex rounded border border-light-outline-variant bg-light-surface-container-lowest p-0.5">
                      <button
                        type="button"
                        onClick={() => setRecordType('sale')}
                        className={
                          recordType === 'sale'
                            ? 'px-gutter-sm py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm'
                            : 'px-gutter-sm py-1 rounded text-light-on-surface-variant font-label text-label-sm'
                        }
                      >
                        Past Sale
                      </button>
                      <button
                        type="button"
                        onClick={() => setRecordType('vehicle_detail')}
                        className={
                          recordType === 'vehicle_detail'
                            ? 'px-gutter-sm py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm'
                            : 'px-gutter-sm py-1 rounded text-light-on-surface-variant font-label text-label-sm'
                        }
                      >
                        Detail
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Reg / Invoice No.
                      </span>
                      <input
                        type="text"
                        required
                        value={referenceNo}
                        onChange={(e) => setReferenceNo(e.target.value)}
                        placeholder="KA-03-MJ-4082"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-sm uppercase focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">Category</span>
                      <select
                        value={vehicleType}
                        onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      >
                        <option value="4w">Four-Wheeler</option>
                        <option value="2w">Two-Wheeler</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">Brand</span>
                      <select
                        required
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      >
                        <option value="">Select Brand</option>
                        {BRAND_OPTIONS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">Model</span>
                      <input
                        type="text"
                        required
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        placeholder="Creta SX"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">Year</span>
                      <select
                        required
                        value={year}
                        onChange={(e) => setYear(e.target.value)}
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      >
                        {YEAR_OPTIONS.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">City</span>
                      <select
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      >
                        {CITY_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Vehicle Price (₹)
                      </span>
                      <input
                        type="text"
                        required
                        value={vehiclePriceInput}
                        onChange={(e) => setVehiclePriceInput(e.target.value)}
                        placeholder="5,90,000"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Sold On Price (₹)
                      </span>
                      <input
                        type="text"
                        required
                        value={soldPriceInput}
                        onChange={(e) => setSoldPriceInput(e.target.value)}
                        placeholder="6,45,000"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1 col-span-2">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Sale / Entry Date
                      </span>
                      <input
                        type="date"
                        value={saleDate}
                        onChange={(e) => setSaleDate(e.target.value)}
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="rounded bg-light-surface-container-lowest border border-light-outline-variant px-gutter-sm py-2 flex items-center justify-between">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Net Profit
                    </span>
                    <span
                      className={`font-headline text-title-md tabular-nums ${
                        liveNetProfit >= 0 ? 'text-success' : 'text-light-error'
                      }`}
                    >
                      {formatSignedINR(liveNetProfit)}
                    </span>
                  </div>
                </div>

                {/* Column 2: Buyer Information */}
                <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
                  <h3 className="font-headline text-title-md text-light-primary">
                    2. Buyer Information
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Buyer Name
                      </span>
                      <input
                        type="text"
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="N. SENTHIL KUMAR"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Father&apos;s Name
                      </span>
                      <input
                        type="text"
                        value={buyerFatherName}
                        onChange={(e) => setBuyerFatherName(e.target.value)}
                        placeholder="Natarajan"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Phone Number
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="9841530747"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Landmark
                      </span>
                      <input
                        type="text"
                        value={buyerLandmark}
                        onChange={(e) => setBuyerLandmark(e.target.value)}
                        placeholder="Near Panagal Park"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1 sm:col-span-2">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Buyer Address
                      </span>
                      <textarea
                        rows={3}
                        value={buyerAddress}
                        onChange={(e) => setBuyerAddress(e.target.value)}
                        placeholder="Door no., street, area, city, pincode..."
                        className="w-full px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>
                  </div>
                </div>

                {/* Column 3: Seller Information */}
                <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-gutter-sm">
                  <h3 className="font-headline text-title-md text-light-secondary">
                    3. Seller Information
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Seller Name
                      </span>
                      <input
                        type="text"
                        value={sellerName}
                        onChange={(e) => setSellerName(e.target.value)}
                        placeholder="Karthik Subramanian"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Father&apos;s Name
                      </span>
                      <input
                        type="text"
                        value={sellerFatherName}
                        onChange={(e) => setSellerFatherName(e.target.value)}
                        placeholder="Subramanian V"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Phone Number
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={sellerPhone}
                        onChange={(e) => setSellerPhone(e.target.value)}
                        placeholder="9840177819"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md tabular-nums focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Landmark
                      </span>
                      <input
                        type="text"
                        value={sellerLandmark}
                        onChange={(e) => setSellerLandmark(e.target.value)}
                        placeholder="Near Adyar Signal"
                        className="w-full min-h-[40px] px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1 sm:col-span-2">
                      <span className="font-label text-label-sm text-light-on-surface">
                        Seller Address
                      </span>
                      <textarea
                        rows={3}
                        value={sellerAddress}
                        onChange={(e) => setSellerAddress(e.target.value)}
                        placeholder="Door no., street, area, city, pincode..."
                        className="w-full px-gutter-sm py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {typingMatches.length > 0 && (
                <div className="animate-slide-down p-gutter-sm rounded bg-light-surface-container-low border border-light-primary/40 flex flex-wrap items-center gap-gutter-xs">
                  <span className="font-label text-label-sm text-light-primary mr-1">
                    Existing match found:
                  </span>
                  {typingMatches.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => loadRecordIntoForm(m)}
                      className="px-gutter-sm py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary font-body text-body-sm text-light-on-surface"
                    >
                      <strong className="font-mono text-mono-sm">{m.referenceNo}</strong> • {m.brand}{' '}
                      {m.model} ({m.buyerName || m.customerName})
                    </button>
                  ))}
                </div>
              )}

              {/* Bottom Row: Notes, Photos & Save */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-end pt-gutter-sm border-t border-light-outline-variant">
                <label className="lg:col-span-5 flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface">
                    Notes / Service &amp; Payment Details
                  </span>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="RC transfer status, payment mode, service details..."
                    className="w-full min-h-[42px] px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:outline-none"
                  />
                </label>

                <div className="lg:col-span-4 flex flex-wrap items-center gap-gutter-sm">
                  <label className="inline-flex items-center gap-gutter-xs px-gutter-md min-h-[42px] rounded border border-dashed border-light-outline-variant bg-light-surface-container-low cursor-pointer hover:border-light-primary font-label text-label-md text-light-on-surface">
                    <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
                      add_a_photo
                    </span>
                    <span>
                      {uploading ? 'Uploading...' : `Photos (${photos.length}/4)`}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      disabled={!user || uploading || photos.length >= 4}
                      onChange={handlePhotoUpload}
                      className="sr-only"
                    />
                  </label>

                  {photos.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative w-11 h-11 rounded overflow-hidden border border-light-outline-variant shrink-0"
                    >
                      <VehicleImage
                        src={url}
                        alt={`Record photo ${idx + 1}`}
                        type={vehicleType}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove photo"
                        className="absolute top-0 right-0 w-4 h-4 bg-light-surface-container-lowest text-light-on-surface flex items-center justify-center border-b border-l border-light-outline-variant"
                      >
                        <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                          close
                        </span>
                      </button>
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-3 flex items-center justify-end gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => resetForm(true)}
                    className="min-h-[42px] px-gutter-md rounded border border-light-outline-variant font-label text-label-md text-light-on-surface-variant hover:border-light-primary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!user || saving || uploading}
                    className="flex-1 min-h-[42px] px-gutter-lg rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : editingId ? 'Update Record' : 'Save Record'}
                  </button>
                </div>
              </div>
            </form>
          </section>
        )}

        {/* Live Net Profit & Price Comparison Chart */}
        {showChart && !loading && filteredRecords.length > 0 && (
          <NetProfitChart records={filteredRecords} onSelectRecord={setSelectedRecord} />
        )}

        {/* Full-Width Search, Filter & Neat Arrangement Toolbar */}
        <section className="flex flex-col gap-gutter-md">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col md:flex-row md:items-center gap-gutter-sm">
              <div className="relative flex-1 flex items-center">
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
                  aria-label="Search stored records"
                  placeholder="Search by Buyer or Seller Name, Father's Name, Phone, Address, Landmark, Reg No., or Vehicle..."
                  className="w-full min-h-[44px] pl-10 pr-gutter-md py-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:bg-light-surface-container-lowest focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </div>

              <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
                <div
                  className="inline-flex rounded border border-light-outline-variant bg-light-surface-container-low p-0.5"
                  role="tablist"
                  aria-label="Arrange view mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'cards'}
                    onClick={() => setViewMode('cards')}
                    className={
                      viewMode === 'cards'
                        ? 'inline-flex items-center gap-1 px-gutter-sm py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md'
                        : 'inline-flex items-center gap-1 px-gutter-sm py-1.5 rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md'
                    }
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      view_agenda
                    </span>
                    <span>Card View</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'table'}
                    onClick={() => setViewMode('table')}
                    className={
                      viewMode === 'table'
                        ? 'inline-flex items-center gap-1 px-gutter-sm py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md'
                        : 'inline-flex items-center gap-1 px-gutter-sm py-1.5 rounded text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md'
                    }
                  >
                    <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                      table_rows
                    </span>
                    <span>Table View</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowChart((prev) => !prev)}
                  className="px-gutter-sm py-1.5 min-h-[38px] rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:border-light-primary hover:text-light-primary font-label text-label-md"
                >
                  {showChart ? 'Hide Chart' : 'Show Chart'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
              <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist" aria-label="Record type filter">
                {(
                  [
                    { key: 'all', label: `All (${summary.total})` },
                    { key: 'sale', label: `Past Sales (${summary.salesCount})` },
                    { key: 'vehicle_detail', label: `Vehicle Details (${summary.vehicleDetailsCount})` },
                  ] as const
                ).map((tab) => {
                  const active = typeFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTypeFilter(tab.key)}
                      className={
                        active
                          ? 'px-gutter-md py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md'
                          : 'px-gutter-md py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:border-light-primary font-label text-label-md'
                      }
                    >
                      {tab.label}
                    </button>
                  );
                })}

                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="px-gutter-sm py-1.5 rounded font-label text-label-sm text-light-primary hover:underline"
                  >
                    Clear search
                  </button>
                )}
              </div>

              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Showing {filteredRecords.length} of {summary.total} saved record{summary.total === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* Records Display */}
          {loading ? (
            <div className="flex flex-col gap-gutter-md">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-44 bg-light-surface-container-lowest border border-light-outline-variant rounded-md animate-pulse"
                />
              ))}
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center flex flex-col items-center gap-gutter-xs">
              <span className="material-symbols-outlined text-headline-lg text-light-on-surface-variant" aria-hidden="true">
                search_off
              </span>
              <h3 className="font-headline text-title-lg text-light-on-surface">
                {searchQuery
                  ? `No stored records match "${searchQuery}"`
                  : 'No saved records yet'}
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {searchQuery
                  ? 'Try another registration number, buyer name, seller name, phone, or landmark.'
                  : 'Click "Add New Record" above to store your first vehicle sale and buyer/seller details.'}
              </p>
            </div>
          ) : viewMode === 'table' ? (
            /* Neat Structured Register Table View */
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[980px]">
                  <thead>
                    <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-sm uppercase tracking-wide text-light-on-surface-variant">
                      <th className="py-3 px-gutter-md">Vehicle &amp; Reg No.</th>
                      <th className="py-3 px-gutter-md">Buyer Information</th>
                      <th className="py-3 px-gutter-md">Seller Information</th>
                      <th className="py-3 px-gutter-md text-right">Vehicle Price</th>
                      <th className="py-3 px-gutter-md text-right">Sold Price</th>
                      <th className="py-3 px-gutter-md text-right">Net Profit</th>
                      <th className="py-3 px-gutter-md text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {filteredRecords.map((rec) => {
                      const { vehiclePrice, soldPrice, netProfit } = getRecordPricing(rec);
                      return (
                        <tr
                          key={rec.id}
                          className="hover:bg-light-surface-container-low/60 align-top transition-colors"
                        >
                          <td className="py-3 px-gutter-md">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={
                                    rec.recordType === 'sale'
                                      ? 'px-1.5 py-0.5 rounded bg-success-container text-on-success-container font-label text-[10px]'
                                      : 'px-1.5 py-0.5 rounded bg-light-surface-container text-light-primary font-label text-[10px]'
                                  }
                                >
                                  {rec.recordType === 'sale' ? 'Sale' : 'Detail'}
                                </span>
                                <span className="font-mono text-mono-sm text-light-on-surface">
                                  {rec.referenceNo}
                                </span>
                              </div>
                              <p className="font-headline text-title-md text-light-on-surface">
                                {rec.year} {rec.brand} {rec.model}
                              </p>
                              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                                {rec.city} • {formatIndianDate(rec.saleDate)}
                              </p>
                            </div>
                          </td>

                          <td className="py-3 px-gutter-md">
                            <div className="flex flex-col gap-0.5 text-body-sm">
                              <p className="font-label text-light-on-surface">
                                {rec.buyerName || rec.customerName || '—'}
                                {rec.buyerFatherName ? (
                                  <span className="font-body text-light-on-surface-variant">
                                    {' '}• S/o {rec.buyerFatherName}
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-light-on-surface-variant tabular-nums">
                                {rec.buyerPhone || rec.customerPhone || '—'}
                              </p>
                              {rec.buyerAddress && (
                                <p className="text-light-on-surface-variant max-w-[230px]">
                                  {rec.buyerAddress}
                                </p>
                              )}
                              {rec.buyerLandmark && (
                                <p className="text-light-on-surface-variant">
                                  Landmark: {rec.buyerLandmark}
                                </p>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-gutter-md">
                            <div className="flex flex-col gap-0.5 text-body-sm">
                              <p className="font-label text-light-on-surface">
                                {rec.sellerName || '—'}
                                {rec.sellerFatherName ? (
                                  <span className="font-body text-light-on-surface-variant">
                                    {' '}• S/o {rec.sellerFatherName}
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-light-on-surface-variant tabular-nums">
                                {rec.sellerPhone || '—'}
                              </p>
                              {rec.sellerAddress && (
                                <p className="text-light-on-surface-variant max-w-[230px]">
                                  {rec.sellerAddress}
                                </p>
                              )}
                              {rec.sellerLandmark && (
                                <p className="text-light-on-surface-variant">
                                  Landmark: {rec.sellerLandmark}
                                </p>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-gutter-md text-right font-label text-body-md text-light-on-surface tabular-nums whitespace-nowrap">
                            {formatINR(vehiclePrice)}
                          </td>

                          <td className="py-3 px-gutter-md text-right font-label text-body-md text-light-primary tabular-nums whitespace-nowrap">
                            {formatINR(soldPrice)}
                          </td>

                          <td
                            className={`py-3 px-gutter-md text-right font-headline text-title-md tabular-nums whitespace-nowrap ${
                              netProfit >= 0 ? 'text-success' : 'text-light-error'
                            }`}
                          >
                            {formatSignedINR(netProfit)}
                          </td>

                          <td className="py-3 px-gutter-md text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setSelectedRecord(rec)}
                                className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary"
                              >
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => loadRecordIntoForm(rec)}
                                className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-label-sm text-light-primary hover:border-light-primary"
                              >
                                Edit
                              </button>
                              {user &&
                                (confirmDeleteId === rec.id ? (
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(rec.id)}
                                    className="px-2.5 py-1 rounded bg-light-error text-light-on-error font-label text-label-sm"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(rec.id)}
                                    className="px-2.5 py-1 rounded border border-light-outline-variant font-label text-label-sm text-light-error hover:bg-light-error-container"
                                  >
                                    Delete
                                  </button>
                                ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* Neat Full-Width Structured Card View */
            <div className="flex flex-col gap-gutter-md">
              {filteredRecords.map((rec, idx) => {
                const { vehiclePrice, soldPrice, netProfit } = getRecordPricing(rec);
                return (
                  <article
                    key={rec.id}
                    style={{ animationDelay: `${Math.min(idx, 6) * 45}ms` }}
                    className="group motion-box animate-card-enter bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden hover:border-light-primary"
                  >
                    {/* Card Header Bar: Vehicle Summary on Left, Pricing & Net Profit Strip on Right */}
                    <div className="p-gutter-md md:px-gutter-lg bg-light-surface-container-low/70 border-b border-light-outline-variant flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
                      <div className="flex items-center gap-gutter-md min-w-0">
                        {rec.photos[0] ? (
                          <div className="overflow-hidden rounded shrink-0 border border-light-outline-variant">
                            <VehicleImage
                              src={rec.photos[0]}
                              alt={`${rec.year} ${rec.brand} ${rec.model}`}
                              type={rec.vehicleType}
                              className="w-20 h-16 object-cover motion-zoom-img group-hover:scale-105"
                            />
                          </div>
                        ) : (
                          <div className="w-20 h-16 rounded bg-light-surface-container flex items-center justify-center text-light-primary shrink-0 border border-light-outline-variant">
                            <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                              {rec.vehicleType === '2w' ? 'two_wheeler' : 'directions_car'}
                            </span>
                          </div>
                        )}

                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-gutter-xs">
                            <span
                              className={
                                rec.recordType === 'sale'
                                  ? 'px-gutter-sm py-0.5 rounded bg-success-container text-on-success-container font-label text-label-sm'
                                  : 'px-gutter-sm py-0.5 rounded bg-light-surface-container text-light-primary font-label text-label-sm'
                              }
                            >
                              {rec.recordType === 'sale' ? 'Past Sale' : 'Vehicle Detail'}
                            </span>
                            <span className="font-mono text-mono-sm text-light-on-surface bg-light-surface-container-lowest px-gutter-sm py-0.5 rounded border border-light-outline-variant">
                              {rec.referenceNo}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                              {rec.city} • {formatIndianDate(rec.saleDate)}
                            </span>
                          </div>

                          <h3 className="font-headline text-title-lg text-light-on-surface">
                            {rec.year} {rec.brand} {rec.model}
                          </h3>
                        </div>
                      </div>

                      {/* Financial Strip */}
                      <div className="grid grid-cols-3 divide-x divide-light-outline-variant bg-light-surface-container-lowest border border-light-outline-variant rounded shrink-0">
                        <div className="px-gutter-md py-gutter-xs">
                          <p className="font-body text-label-sm text-light-on-surface-variant">
                            Vehicle Price
                          </p>
                          <p className="font-headline text-title-md text-light-on-surface tabular-nums">
                            {formatINR(vehiclePrice)}
                          </p>
                        </div>
                        <div className="px-gutter-md py-gutter-xs">
                          <p className="font-body text-label-sm text-light-on-surface-variant">
                            Sold On Price
                          </p>
                          <p className="font-headline text-title-md text-light-primary tabular-nums">
                            {formatINR(soldPrice)}
                          </p>
                        </div>
                        <div className="px-gutter-md py-gutter-xs">
                          <p className="font-body text-label-sm text-light-on-surface-variant">
                            Net Profit
                          </p>
                          <p
                            className={`font-headline text-title-md tabular-nums ${
                              netProfit >= 0 ? 'text-success' : 'text-light-error'
                            }`}
                          >
                            {formatSignedINR(netProfit)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Card Body: Neat Aligned 2-Column Buyer & Seller Ledger */}
                    <div className="p-gutter-md md:px-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                      <div className="rounded p-gutter-md bg-light-surface-container-low/60 border border-light-outline-variant/70 flex flex-col gap-1">
                        <p className="font-label text-label-sm uppercase tracking-wide text-light-primary pb-1 mb-1 border-b border-light-outline-variant/60">
                          Buyer Information
                        </p>
                        <DetailRow label="Name" value={rec.buyerName || rec.customerName} />
                        <DetailRow label="Father's Name" value={rec.buyerFatherName} />
                        <DetailRow label="Phone" value={rec.buyerPhone || rec.customerPhone} mono />
                        <DetailRow label="Address" value={rec.buyerAddress} />
                        <DetailRow label="Landmark" value={rec.buyerLandmark} />
                      </div>

                      <div className="rounded p-gutter-md bg-light-surface-container-low/60 border border-light-outline-variant/70 flex flex-col gap-1">
                        <p className="font-label text-label-sm uppercase tracking-wide text-light-secondary pb-1 mb-1 border-b border-light-outline-variant/60">
                          Seller Information
                        </p>
                        <DetailRow label="Name" value={rec.sellerName} />
                        <DetailRow label="Father's Name" value={rec.sellerFatherName} />
                        <DetailRow label="Phone" value={rec.sellerPhone} mono />
                        <DetailRow label="Address" value={rec.sellerAddress} />
                        <DetailRow label="Landmark" value={rec.sellerLandmark} />
                      </div>
                    </div>

                    {/* Card Footer: Notes & Actions */}
                    <footer className="px-gutter-md md:px-gutter-lg py-gutter-sm border-t border-light-outline-variant bg-light-surface-container-lowest flex flex-wrap items-center justify-between gap-gutter-sm">
                      <p className="font-body text-body-sm text-light-on-surface-variant flex-1 min-w-[220px]">
                        {rec.notes ? (
                          <>
                            <span className="font-label text-light-on-surface">Notes: </span>
                            {rec.notes}
                          </>
                        ) : (
                          'No additional notes recorded.'
                        )}
                      </p>

                      <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedRecord(rec)}
                          className="px-gutter-md py-gutter-xs min-h-[36px] rounded border border-light-outline-variant text-light-on-surface font-label text-label-md hover:border-light-primary"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => loadRecordIntoForm(rec)}
                          className="px-gutter-md py-gutter-xs min-h-[36px] rounded border border-light-outline-variant text-light-primary font-label text-label-md hover:border-light-primary"
                        >
                          Edit Record
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/sell?fromRecord=${encodeURIComponent(rec.id)}`)}
                          className="px-gutter-md py-gutter-xs min-h-[36px] rounded bg-light-surface-container-low text-light-primary font-label text-label-md hover:bg-light-surface-container"
                        >
                          Use in Sell Form
                        </button>

                        {user &&
                          (confirmDeleteId === rec.id ? (
                            <div className="flex items-center gap-gutter-xs">
                              <button
                                type="button"
                                onClick={() => handleDelete(rec.id)}
                                className="px-gutter-sm py-gutter-xs min-h-[36px] rounded bg-light-error text-light-on-error font-label text-label-md"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-gutter-sm py-gutter-xs min-h-[36px] rounded border border-light-outline-variant text-light-on-surface-variant font-label text-label-md"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rec.id)}
                              className="px-gutter-sm py-gutter-xs min-h-[36px] rounded border border-light-outline-variant text-light-error font-label text-label-md hover:bg-light-error-container"
                            >
                              Delete
                            </button>
                          ))}
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Full Record Details Modal */}
      {selectedRecord && (() => {
        const { vehiclePrice, soldPrice, netProfit } = getRecordPricing(selectedRecord);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Stored Record Details"
            className="animate-backdrop-fade fixed inset-0 z-50 bg-light-on-surface/50 flex items-center justify-center p-gutter-md"
          >
            <div className="animate-modal-pop bg-light-surface-container-lowest border border-light-outline-variant rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-start justify-between gap-gutter-md pb-gutter-sm border-b border-light-outline-variant">
                <div>
                  <span className="font-mono text-mono-sm text-light-primary">
                    {selectedRecord.referenceNo}
                  </span>
                  <h2 className="font-headline text-headline-sm text-light-on-surface">
                    {selectedRecord.year} {selectedRecord.brand} {selectedRecord.model}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {selectedRecord.recordType === 'sale' ? 'Past Sale' : 'Vehicle Detail'} •{' '}
                    {selectedRecord.city} • {formatIndianDate(selectedRecord.saleDate)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  aria-label="Close record details"
                  className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:border-light-primary"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>

              {selectedRecord.photos.length > 0 && (
                <div className="grid grid-cols-2 gap-gutter-sm">
                  {selectedRecord.photos.map((src, idx) => (
                    <VehicleImage
                      key={`${src}-${idx}`}
                      src={src}
                      alt={`Vehicle photo ${idx + 1}`}
                      type={selectedRecord.vehicleType}
                      className="w-full h-36 object-cover rounded border border-light-outline-variant"
                    />
                  ))}
                </div>
              )}

              {/* Pricing & Net Profit Summary */}
              <div className="grid grid-cols-3 gap-gutter-sm">
                <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant/60">
                  <p className="font-body text-body-sm text-light-on-surface-variant">Vehicle Price</p>
                  <p className="font-headline text-title-md text-light-on-surface tabular-nums">
                    {formatINR(vehiclePrice)}
                  </p>
                </div>
                <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant/60">
                  <p className="font-body text-body-sm text-light-on-surface-variant">Sold On Price</p>
                  <p className="font-headline text-title-md text-light-primary tabular-nums">
                    {formatINR(soldPrice)}
                  </p>
                </div>
                <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant/60">
                  <p className="font-body text-body-sm text-light-on-surface-variant">Net Profit</p>
                  <p
                    className={`font-headline text-title-md tabular-nums ${
                      netProfit >= 0 ? 'text-success' : 'text-light-error'
                    }`}
                  >
                    {formatSignedINR(netProfit)}
                  </p>
                </div>
              </div>

              {/* Buyer & Seller Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1">
                  <h3 className="font-headline text-title-md text-light-primary pb-1 mb-1 border-b border-light-outline-variant/60">
                    Buyer Information
                  </h3>
                  <DetailRow
                    label="Name"
                    value={selectedRecord.buyerName || selectedRecord.customerName}
                  />
                  <DetailRow label="Father's Name" value={selectedRecord.buyerFatherName} />
                  <DetailRow
                    label="Phone"
                    value={selectedRecord.buyerPhone || selectedRecord.customerPhone}
                    mono
                  />
                  <DetailRow label="Address" value={selectedRecord.buyerAddress} />
                  <DetailRow label="Landmark" value={selectedRecord.buyerLandmark} />
                </div>

                <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1">
                  <h3 className="font-headline text-title-md text-light-secondary pb-1 mb-1 border-b border-light-outline-variant/60">
                    Seller Information
                  </h3>
                  <DetailRow label="Name" value={selectedRecord.sellerName} />
                  <DetailRow label="Father's Name" value={selectedRecord.sellerFatherName} />
                  <DetailRow label="Phone" value={selectedRecord.sellerPhone} mono />
                  <DetailRow label="Address" value={selectedRecord.sellerAddress} />
                  <DetailRow label="Landmark" value={selectedRecord.sellerLandmark} />
                </div>
              </div>

              {selectedRecord.notes && (
                <div className="p-gutter-md rounded bg-light-surface-container-low border border-light-outline-variant">
                  <p className="font-label text-label-md text-light-on-surface mb-1">
                    Notes &amp; Details
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {selectedRecord.notes}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => loadRecordIntoForm(selectedRecord)}
                  className="px-gutter-md py-gutter-xs min-h-[40px] rounded border border-light-outline-variant text-light-on-surface font-label text-label-md hover:border-light-primary"
                >
                  Edit Record
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedRecord.id;
                    setSelectedRecord(null);
                    navigate(`/sell?fromRecord=${encodeURIComponent(id)}`);
                  }}
                  className="px-gutter-md py-gutter-xs min-h-[40px] rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container"
                >
                  Use in Sell Form
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <AppFooter />
    </div>
  );
}
