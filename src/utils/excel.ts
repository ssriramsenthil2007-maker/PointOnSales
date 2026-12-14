import * as XLSX from 'xlsx';
import type {
  FuelType,
  RecordEntryType,
  StoredRecord,
  VehicleListing,
  VehicleType,
} from '../types.ts';
import { parseINRInput } from './format.ts';

export interface ImportedRecordRow {
  recordType: RecordEntryType;
  referenceNo: string;
  vehicleType: VehicleType;
  brand: string;
  model: string;
  year: number;
  customerName: string;
  customerPhone: string;
  buyerName: string;
  buyerFatherName: string;
  buyerAddress: string;
  buyerPhone: string;
  buyerLandmark: string;
  sellerName: string;
  sellerFatherName: string;
  sellerAddress: string;
  sellerPhone: string;
  sellerLandmark: string;
  vehiclePrice: number;
  soldPrice: number;
  netProfit: number;
  city: string;
  saleDate: string;
  amount: number;
  notes: string;
}

export interface ImportedListingRow {
  code?: string;
  type: VehicleType;
  brand: string;
  model: string;
  year: number;
  kmDriven: number;
  fuelType: FuelType;
  transmission: string;
  city: string;
  price: number;
  description: string;
}

function todaySlug(): string {
  return new Date().toISOString().slice(0, 10);
}

function normalizeHeader(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function getField(row: Record<string, unknown>, aliases: string[]): string {
  const entries = Object.entries(row);
  for (const alias of aliases) {
    const target = normalizeHeader(alias);
    for (const [k, v] of entries) {
      if (normalizeHeader(k) === target && v !== undefined && v !== null) {
        const str = String(v).trim();
        if (str) return str;
      }
    }
  }
  return '';
}

function parseExcelDate(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 20000) {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const mm = String(parsed.m).padStart(2, '0');
      const dd = String(parsed.d).padStart(2, '0');
      return `${parsed.y}-${mm}-${dd}`;
    }
  }
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  const str = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const ddmmyyyy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(str);
  if (ddmmyyyy) {
    const dd = ddmmyyyy[1].padStart(2, '0');
    const mm = ddmmyyyy[2].padStart(2, '0');
    return `${ddmmyyyy[3]}-${mm}-${dd}`;
  }
  return new Date().toISOString().slice(0, 10);
}

function parseVehicleTypeValue(raw: string): VehicleType {
  const lower = raw.toLowerCase();
  if (lower.includes('2') || lower.includes('two') || lower.includes('bike') || lower.includes('scooter')) {
    return '2w';
  }
  return '4w';
}

function parseFuelValue(raw: string): FuelType {
  const lower = raw.toLowerCase();
  if (lower.includes('diesel')) return 'Diesel';
  if (lower.includes('cng')) return 'CNG';
  if (lower.includes('elec') || lower === 'ev') return 'Electric';
  return 'Petrol';
}

export function exportRecordsToExcel(records: StoredRecord[]): void {
  const rows = records.map((rec) => {
    const vehiclePrice = rec.vehiclePrice ?? rec.amount ?? 0;
    const soldPrice = rec.soldPrice ?? rec.amount ?? 0;
    const netProfit = rec.netProfit ?? soldPrice - vehiclePrice;

    return {
      'Record Type': rec.recordType === 'sale' ? 'Past Sale' : 'Vehicle Detail',
      'Reg / Invoice No.': rec.referenceNo,
      Category: rec.vehicleType === '2w' ? 'Two-Wheeler' : 'Four-Wheeler',
      Brand: rec.brand,
      Model: rec.model,
      Year: rec.year,
      'Vehicle Price (INR)': vehiclePrice,
      'Sold On Price (INR)': soldPrice,
      'Net Profit (INR)': netProfit,
      'Buyer Name': rec.buyerName || rec.customerName || '',
      "Buyer Father's Name": rec.buyerFatherName || '',
      'Buyer Phone': rec.buyerPhone || rec.customerPhone || '',
      'Buyer Address': rec.buyerAddress || '',
      'Buyer Landmark': rec.buyerLandmark || '',
      'Seller Name': rec.sellerName || '',
      "Seller Father's Name": rec.sellerFatherName || '',
      'Seller Phone': rec.sellerPhone || '',
      'Seller Address': rec.sellerAddress || '',
      'Seller Landmark': rec.sellerLandmark || '',
      City: rec.city,
      'Sale / Entry Date': rec.saleDate,
      Notes: rec.notes,
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 15 },
    { wch: 20 },
    { wch: 14 },
    { wch: 16 },
    { wch: 18 },
    { wch: 8 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
    { wch: 22 },
    { wch: 20 },
    { wch: 15 },
    { wch: 30 },
    { wch: 22 },
    { wch: 22 },
    { wch: 20 },
    { wch: 15 },
    { wch: 30 },
    { wch: 22 },
    { wch: 14 },
    { wch: 16 },
    { wch: 36 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Saved Records');
  XLSX.writeFile(workbook, `PointOnSales_Saved_Records_${todaySlug()}.xlsx`);
}

export async function parseRecordsFromExcelFile(file: File): Promise<ImportedRecordRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];

  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const parsed: ImportedRecordRow[] = [];
  for (const row of rawRows) {
    const referenceNo = getField(row, [
      'Reg / Invoice No.',
      'Reg No',
      'Registration No',
      'Invoice No',
      'Reference No',
      'Reference',
    ]).toUpperCase();
    const brand = getField(row, ['Brand', 'Make', 'Vehicle Brand']);
    const model = getField(row, ['Model', 'Model & Variant', 'Vehicle Model', 'Variant']);

    const buyerName = getField(row, [
      'Buyer Name',
      'Customer / Owner',
      'Customer Name',
      'Owner Name',
      'Customer',
      'Owner',
      'Name',
    ]);
    const sellerName = getField(row, ['Seller Name', 'Dealer Name', 'Previous Owner']);
    const customerName = buyerName || sellerName;

    if (!referenceNo || !brand || !model || !customerName) {
      continue;
    }

    const typeRaw = getField(row, ['Record Type', 'Type', 'Entry Type']).toLowerCase();
    const recordType: RecordEntryType = typeRaw.includes('detail') ? 'vehicle_detail' : 'sale';

    const categoryRaw = getField(row, ['Category', 'Vehicle Type', 'Wheeler']);
    const vehicleType = parseVehicleTypeValue(categoryRaw);

    const yearRaw = Number(getField(row, ['Year', 'Model Year']));
    const year =
      Number.isInteger(yearRaw) && yearRaw >= 1995 && yearRaw <= 2027
        ? yearRaw
        : new Date().getFullYear();

    const buyerFatherName = getField(row, ["Buyer Father's Name", 'Buyer Father Name', 'Father Name']);
    const buyerPhone = getField(row, ['Buyer Phone', 'Contact Number', 'Phone', 'Mobile', 'Mobile Number']);
    const buyerAddress = getField(row, ['Buyer Address', 'Address']);
    const buyerLandmark = getField(row, ['Buyer Landmark', 'Landmark']);

    const sellerFatherName = getField(row, ["Seller Father's Name", 'Seller Father Name']);
    const sellerPhone = getField(row, ['Seller Phone', 'Seller Mobile']);
    const sellerAddress = getField(row, ['Seller Address']);
    const sellerLandmark = getField(row, ['Seller Landmark']);

    const city = getField(row, ['City', 'Location']) || 'Chennai';

    const rawDateKey = Object.keys(row).find((k) =>
      ['saleentrydate', 'saledate', 'entrydate', 'date'].includes(normalizeHeader(k))
    );
    const saleDate = parseExcelDate(rawDateKey ? row[rawDateKey] : '');

    const fallbackAmount = parseINRInput(getField(row, ['Amount (INR)', 'Amount', 'Price', 'Value']));
    const vehiclePriceRaw = getField(row, ['Vehicle Price (INR)', 'Vehicle Price', 'Purchase Price', 'Cost Price']);
    const soldPriceRaw = getField(row, ['Sold On Price (INR)', 'Vehicle Sold On Price', 'Sold Price', 'Sale Price']);

    const vehiclePrice = vehiclePriceRaw ? parseINRInput(vehiclePriceRaw) : fallbackAmount;
    const soldPrice = soldPriceRaw ? parseINRInput(soldPriceRaw) : fallbackAmount;
    const netProfit = soldPrice - vehiclePrice;

    const notes = getField(row, ['Notes', 'Remarks', 'Details', 'Description']);

    parsed.push({
      recordType,
      referenceNo,
      vehicleType,
      brand,
      model,
      year,
      customerName,
      customerPhone: buyerPhone || sellerPhone,
      buyerName: buyerName || customerName,
      buyerFatherName,
      buyerAddress,
      buyerPhone,
      buyerLandmark,
      sellerName,
      sellerFatherName,
      sellerAddress,
      sellerPhone,
      sellerLandmark,
      vehiclePrice: Number.isFinite(vehiclePrice) && vehiclePrice >= 0 ? vehiclePrice : 0,
      soldPrice: Number.isFinite(soldPrice) && soldPrice >= 0 ? soldPrice : 0,
      netProfit,
      city,
      saleDate,
      amount: soldPrice > 0 ? soldPrice : vehiclePrice,
      notes,
    });
  }

  return parsed;
}

export function exportListingsToExcel(listings: VehicleListing[]): void {
  const rows = listings.map((item) => ({
    'Listing Code': item.code,
    Status:
      item.status === 'active'
        ? 'Active'
        : item.status === 'pending'
          ? 'Pending Review'
          : 'Sold',
    Category: item.type === '2w' ? 'Two-Wheeler' : 'Four-Wheeler',
    Brand: item.brand,
    Model: item.model,
    Year: item.year,
    'Kilometers Driven': item.kmDriven,
    'Fuel Type': item.fuelType,
    Transmission: item.transmission,
    City: item.city,
    'Asking Price (INR)': item.price,
    Views: item.views,
    Inquiries: item.inquiriesCount,
    'Sold Date': item.soldAt ? item.soldAt.slice(0, 10) : '',
    Description: item.description,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 16 },
    { wch: 14 },
    { wch: 15 },
    { wch: 16 },
    { wch: 18 },
    { wch: 8 },
    { wch: 16 },
    { wch: 12 },
    { wch: 16 },
    { wch: 14 },
    { wch: 16 },
    { wch: 8 },
    { wch: 10 },
    { wch: 14 },
    { wch: 42 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'My Listings');
  XLSX.writeFile(workbook, `PointOnSales_My_Listings_${todaySlug()}.xlsx`);
}

export async function parseListingsFromExcelFile(file: File): Promise<ImportedListingRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];

  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const parsed: ImportedListingRow[] = [];
  for (const row of rawRows) {
    const brand = getField(row, ['Brand', 'Make', 'Vehicle Brand']);
    const model = getField(row, ['Model', 'Model & Variant', 'Vehicle Model']);
    const priceRaw = getField(row, ['Asking Price (INR)', 'Price', 'Amount (INR)', 'Amount']);
    const price = parseINRInput(priceRaw);

    if (!brand || !model || !Number.isFinite(price) || price < 5000) {
      continue;
    }

    const code = getField(row, ['Listing Code', 'Code', 'ID']).toUpperCase() || undefined;
    const type = parseVehicleTypeValue(getField(row, ['Category', 'Vehicle Type', 'Type']));
    const yearRaw = Number(getField(row, ['Year', 'Registration Year', 'Model Year']));
    const year =
      Number.isInteger(yearRaw) && yearRaw >= 1995 && yearRaw <= 2027
        ? yearRaw
        : new Date().getFullYear();
    const kmRaw = parseINRInput(getField(row, ['Kilometers Driven', 'KM', 'Odometer', 'Mileage']));
    const kmDriven = Number.isFinite(kmRaw) && kmRaw >= 0 ? kmRaw : 0;
    const fuelType = parseFuelValue(getField(row, ['Fuel Type', 'Fuel']));
    const transmission = getField(row, ['Transmission', 'Gearbox']) || 'Manual';
    const city = getField(row, ['City', 'Location']) || 'Bengaluru';
    const description = getField(row, ['Description', 'Notes', 'Seller Notes']);

    parsed.push({
      code,
      type,
      brand,
      model,
      year,
      kmDriven,
      fuelType,
      transmission,
      city,
      price,
      description,
    });
  }

  return parsed;
}
