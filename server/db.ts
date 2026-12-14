import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type {
  FuelType,
  ListingStatus,
  RecordEntryType,
  StoredRecord,
  UserPublic,
  VehicleInquiry,
  VehicleListing,
  VehicleType,
} from '../src/types.ts';
import { isAppsScriptConfigured, loadFromAppsScript, syncToAppsScript } from './appsScript.ts';

export interface StoredUser extends UserPublic {
  passwordHash: string;
  passwordSalt: string;
}

export interface DatabaseSchema {
  users: StoredUser[];
  listings: VehicleListing[];
  inquiries: VehicleInquiry[];
  records: StoredRecord[];
}

export const DATA_DIR = process.env.VERCEL
  ? path.resolve(os.tmpdir(), 'pointonsales-data')
  : path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return { hash: derived, salt: usedSalt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function makeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function normalizeMobile(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function isValidVehicleType(val: unknown): val is VehicleType {
  return val === '2w' || val === '4w';
}

export function isValidFuelType(val: unknown): val is FuelType {
  return val === 'Petrol' || val === 'Diesel' || val === 'CNG' || val === 'Electric';
}

export function isValidListingStatus(val: unknown): val is ListingStatus {
  return val === 'active' || val === 'pending' || val === 'sold';
}

export function isValidRecordType(val: unknown): val is RecordEntryType {
  return val === 'sale' || val === 'vehicle_detail';
}

const PHOTO_CRETA = '/src/assets/images/car_hyundai_creta_1797224155163.jpg';
const PHOTO_CRETA_INTERIOR = '/src/assets/images/car_creta_interior_1797224167258.jpg';
const PHOTO_RE_CLASSIC = '/src/assets/images/bike_royal_enfield_1797224155844.jpg';
const PHOTO_SWIFT = '/src/assets/images/car_maruti_swift_1797224155769.jpg';
const PHOTO_ACTIVA = '/src/assets/images/scooter_honda_activa_1797224168129.jpg';
const PHOTO_NEXON = '/src/assets/images/car_tata_nexon_1797224167869.jpg';
const PHOTO_R15 = '/src/assets/images/bike_yamaha_r15_1797224168352.jpg';

function createSeedRecords(now: string): StoredRecord[] {
  return [
    {
      id: 'rec-seed-101',
      recordType: 'sale',
      referenceNo: 'TN-01-POS-2026-101',
      vehicleType: '4w',
      brand: 'Hyundai',
      model: 'Creta SX',
      year: 2022,
      customerName: 'N. SENTHIL KUMAR',
      customerPhone: '9841530747',
      buyerName: 'N. SENTHIL KUMAR',
      buyerFatherName: 'Natarajan',
      buyerAddress: '42, Anna Salai, T. Nagar, Chennai - 600017',
      buyerPhone: '9841530747',
      buyerLandmark: 'Near Panagal Park',
      sellerName: 'Rohan Kulkarni',
      sellerFatherName: 'Prakash Kulkarni',
      sellerAddress: '18, 12th Main Road, Indiranagar, Bengaluru - 560038',
      sellerPhone: '9845072319',
      sellerLandmark: 'Near CMH Hospital',
      vehiclePrice: 1140000,
      soldPrice: 1260000,
      netProfit: 120000,
      city: 'Chennai',
      saleDate: '2026-11-28',
      amount: 1260000,
      notes: 'Full payment received via bank transfer. RC transfer initiated at Chennai RTO.',
      photos: [PHOTO_CRETA, PHOTO_CRETA_INTERIOR],
      ownerId: 'usr-seed-rohan',
      createdAt: '2026-11-28T11:20:00.000Z',
      updatedAt: now,
    },
    {
      id: 'rec-seed-102',
      recordType: 'sale',
      referenceNo: 'KA-03-MJ-4082',
      vehicleType: '2w',
      brand: 'Royal Enfield',
      model: 'Classic 350',
      year: 2023,
      customerName: 'Suresh Menon',
      customerPhone: '9845072319',
      buyerName: 'Suresh Menon',
      buyerFatherName: 'Raghavan Menon',
      buyerAddress: '14, MG Road, Indiranagar, Bengaluru - 560001',
      buyerPhone: '9845072319',
      buyerLandmark: 'Opposite Trinity Metro Station',
      sellerName: 'Karthik Subramanian',
      sellerFatherName: 'Subramanian V',
      sellerAddress: '9, 2nd Cross, Adyar, Chennai - 600020',
      sellerPhone: '9840177819',
      sellerLandmark: 'Near Adyar Signal',
      vehiclePrice: 152000,
      soldPrice: 175000,
      netProfit: 23000,
      city: 'Bengaluru',
      saleDate: '2026-12-04',
      amount: 175000,
      notes: 'Delivered with 2 keys, service booklet, and comprehensive insurance.',
      photos: [PHOTO_RE_CLASSIC],
      ownerId: 'usr-seed-rohan',
      createdAt: '2026-12-04T15:10:00.000Z',
      updatedAt: now,
    },
    {
      id: 'rec-seed-103',
      recordType: 'vehicle_detail',
      referenceNo: 'MH-02-AB-3912',
      vehicleType: '4w',
      brand: 'Maruti Suzuki',
      model: 'Swift ZXi',
      year: 2021,
      customerName: 'Ananya Deshmukh',
      customerPhone: '9820451920',
      buyerName: 'Ananya Deshmukh',
      buyerFatherName: 'Milind Deshmukh',
      buyerAddress: '204, Lokhandwala Complex, Andheri West, Mumbai - 400053',
      buyerPhone: '9820451920',
      buyerLandmark: 'Near Infinity Mall',
      sellerName: 'Vikram Reddy',
      sellerFatherName: 'Srinivas Reddy',
      sellerAddress: '77, Jubilee Hills Road No. 10, Hyderabad - 500033',
      sellerPhone: '9849061204',
      sellerLandmark: 'Near Madhapur Metro',
      vehiclePrice: 590000,
      soldPrice: 645000,
      netProfit: 55000,
      city: 'Mumbai',
      saleDate: '2026-12-06',
      amount: 645000,
      notes: '140-point inspection passed. Tyres 80% tread remaining.',
      photos: [PHOTO_SWIFT],
      ownerId: 'usr-seed-rohan',
      createdAt: '2026-12-06T09:30:00.000Z',
      updatedAt: now,
    },
  ];
}

export function normalizeStoredRecord(rec: StoredRecord): StoredRecord {
  const seedMap = new Map(createSeedRecords(rec.updatedAt || new Date().toISOString()).map((s) => [s.id, s]));
  const seed = seedMap.get(rec.id);
  const looksShifted = Boolean(
    seed &&
      !rec.city &&
      (rec.sellerName === 'usr-seed-rohan' || (rec.buyerLandmark && rec.buyerLandmark.startsWith('[')))
  );
  if (looksShifted && seed) {
    return seed;
  }

  const isLegacySeed = Boolean(
    seed &&
      rec.vehiclePrice === undefined &&
      rec.soldPrice === undefined &&
      !rec.buyerFatherName &&
      !rec.sellerName
  );

  const rawVehiclePrice = isLegacySeed ? seed!.vehiclePrice : rec.vehiclePrice;
  const rawSoldPrice = isLegacySeed ? seed!.soldPrice : rec.soldPrice;

  const fallbackAmount = Math.round(Number(rec.amount) || 0);
  const vehiclePrice =
    rawVehiclePrice !== undefined && rawVehiclePrice !== null && Number.isFinite(Number(rawVehiclePrice))
      ? Math.round(Number(rawVehiclePrice))
      : fallbackAmount;
  const soldPrice =
    rawSoldPrice !== undefined && rawSoldPrice !== null && Number.isFinite(Number(rawSoldPrice))
      ? Math.round(Number(rawSoldPrice))
      : fallbackAmount;
  const netProfit = soldPrice - vehiclePrice;

  const buyerName = rec.buyerName || (isLegacySeed ? seed!.buyerName : '') || rec.customerName || '';
  const buyerPhone = rec.buyerPhone || (isLegacySeed ? seed!.buyerPhone : '') || rec.customerPhone || '';

  return {
    ...rec,
    customerName: rec.customerName || buyerName || rec.sellerName || '',
    customerPhone: rec.customerPhone || buyerPhone || rec.sellerPhone || '',
    buyerName,
    buyerFatherName: rec.buyerFatherName || (isLegacySeed ? seed!.buyerFatherName : '') || '',
    buyerAddress: rec.buyerAddress || (isLegacySeed ? seed!.buyerAddress : '') || '',
    buyerPhone,
    buyerLandmark: rec.buyerLandmark || (isLegacySeed ? seed!.buyerLandmark : '') || '',
    sellerName: rec.sellerName || (isLegacySeed ? seed!.sellerName : '') || '',
    sellerFatherName: rec.sellerFatherName || (isLegacySeed ? seed!.sellerFatherName : '') || '',
    sellerAddress: rec.sellerAddress || (isLegacySeed ? seed!.sellerAddress : '') || '',
    sellerPhone: rec.sellerPhone || (isLegacySeed ? seed!.sellerPhone : '') || '',
    sellerLandmark: rec.sellerLandmark || (isLegacySeed ? seed!.sellerLandmark : '') || '',
    vehiclePrice,
    soldPrice,
    netProfit,
    amount: fallbackAmount || soldPrice || vehiclePrice,
  };
}

function createInitialDb(): DatabaseSchema {
  const now = new Date().toISOString();
  const { hash, salt } = hashPassword('PointOnSales@123');

  const seedSeller: StoredUser = {
    id: 'usr-seed-rohan',
    fullName: 'Rohan Kulkarni',
    mobile: '+91 98450 72319',
    email: 'rohan@pointonsales.in',
    city: 'Bengaluru',
    initials: 'RK',
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: '2026-11-20T09:00:00.000Z',
  };

  const listings: VehicleListing[] = [
    {
      id: 'veh-creta-4082',
      code: 'POS-BLR-4082',
      type: '4w',
      subType: 'car',
      brand: 'Hyundai',
      model: 'Creta SX',
      year: 2022,
      kmDriven: 18400,
      fuelType: 'Petrol',
      transmission: 'Manual (6-Speed)',
      ownership: '1st Owner',
      rtoLocation: 'KA-03 (Bengaluru)',
      city: 'Bengaluru',
      locality: 'Indiranagar, Bengaluru',
      price: 1285000,
      description:
        'Single-owner, non-accidental 2022 Hyundai Creta SX with complete authorized Hyundai service history. Includes panoramic sunroof, 10.25-inch touchscreen with wireless Android Auto/Apple CarPlay, and comprehensive insurance valid till November 2027.',
      photos: [PHOTO_CRETA, PHOTO_CRETA_INTERIOR],
      verified: true,
      status: 'active',
      ownerId: seedSeller.id,
      sellerName: 'Rohan Kulkarni',
      sellerInitials: 'RK',
      sellerPhone: '+91 98450 72319',
      views: 246,
      inquiriesCount: 9,
      createdAt: '2026-12-01T10:15:00.000Z',
      updatedAt: now,
    },
    {
      id: 'veh-classic-4105',
      code: 'POS-PUN-4105',
      type: '2w',
      subType: 'motorcycle',
      brand: 'Royal Enfield',
      model: 'Classic 350',
      year: 2023,
      kmDriven: 7200,
      fuelType: 'Petrol',
      transmission: 'Dual ABS',
      ownership: '1st Owner',
      rtoLocation: 'MH-12 (Pune)',
      city: 'Pune',
      locality: 'Kothrud, Pune',
      price: 178000,
      description:
        'Well-maintained 2023 Royal Enfield Classic 350 Signals Edition with dual-channel ABS, tripper navigation pod, and genuine alloy wheels. Serviced at authorized Royal Enfield service center.',
      photos: [PHOTO_RE_CLASSIC],
      verified: false,
      status: 'active',
      ownerId: seedSeller.id,
      sellerName: 'Rohan Kulkarni',
      sellerInitials: 'RK',
      sellerPhone: '+91 98450 72319',
      views: 164,
      inquiriesCount: 5,
      createdAt: '2026-12-02T11:30:00.000Z',
      updatedAt: now,
    },
    {
      id: 'veh-swift-3912',
      code: 'POS-MUM-3912',
      type: '4w',
      subType: 'car',
      brand: 'Maruti Suzuki',
      model: 'Swift ZXi',
      year: 2021,
      kmDriven: 29100,
      fuelType: 'Petrol',
      transmission: 'AMT',
      ownership: '1st Owner',
      rtoLocation: 'MH-02 (Mumbai)',
      city: 'Mumbai',
      locality: 'Andheri West, Mumbai',
      price: 645000,
      description:
        'Clean 2021 Maruti Suzuki Swift ZXi AMT automatic with push-button start, automatic climate control, rear camera, and zero-depreciation insurance.',
      photos: [PHOTO_SWIFT],
      verified: true,
      status: 'active',
      ownerId: 'usr-seed-ananya',
      sellerName: 'Ananya Deshmukh',
      sellerInitials: 'AD',
      sellerPhone: '+91 98204 51920',
      views: 198,
      inquiriesCount: 7,
      createdAt: '2026-12-03T08:45:00.000Z',
      updatedAt: now,
    },
    {
      id: 'veh-activa-3819',
      code: 'POS-HYD-3819',
      type: '2w',
      subType: 'scooter',
      brand: 'Honda',
      model: 'Activa 6G',
      year: 2022,
      kmDriven: 11300,
      fuelType: 'Petrol',
      transmission: 'Automatic',
      ownership: '1st Owner',
      rtoLocation: 'TS-09 (Hyderabad)',
      city: 'Hyderabad',
      locality: 'Madhapur, Hyderabad',
      price: 68500,
      description:
        'Smooth city commuter 2022 Honda Activa 6G Deluxe with silent start, LED headlamp, and recent battery & tyre check. RC and PUC up to date.',
      photos: [PHOTO_ACTIVA],
      verified: false,
      status: 'active',
      ownerId: 'usr-seed-vikram',
      sellerName: 'Vikram Reddy',
      sellerInitials: 'VR',
      sellerPhone: '+91 98490 61204',
      views: 112,
      inquiriesCount: 4,
      createdAt: '2026-12-04T14:20:00.000Z',
      updatedAt: now,
    },
    {
      id: 'veh-nexon-4190',
      code: 'POS-DEL-4190',
      type: '4w',
      subType: 'car',
      brand: 'Tata',
      model: 'Nexon XZ+',
      year: 2023,
      kmDriven: 14800,
      fuelType: 'Diesel',
      transmission: 'Manual',
      ownership: '1st Owner',
      rtoLocation: 'DL-03 (Delhi NCR)',
      city: 'Delhi NCR',
      locality: 'Saket, Delhi NCR',
      price: 940000,
      description:
        '5-star Global NCAP safety rated 2023 Tata Nexon XZ+ Diesel with Harman infotainment, multi-drive modes, and complete Tata Motors service records.',
      photos: [PHOTO_NEXON],
      verified: true,
      status: 'active',
      ownerId: 'usr-seed-kabir',
      sellerName: 'Kabir Malhotra',
      sellerInitials: 'KM',
      sellerPhone: '+91 98110 34782',
      views: 221,
      inquiriesCount: 8,
      createdAt: '2026-12-05T16:00:00.000Z',
      updatedAt: now,
    },
    {
      id: 'veh-r15-4204',
      code: 'POS-CHN-4204',
      type: '2w',
      subType: 'motorcycle',
      brand: 'Yamaha',
      model: 'R15 V4',
      year: 2022,
      kmDriven: 9500,
      fuelType: 'Petrol',
      transmission: '6-Speed',
      ownership: '1st Owner',
      rtoLocation: 'TN-01 (Chennai)',
      city: 'Chennai',
      locality: 'Adyar, Chennai',
      price: 142000,
      description:
        '2022 Yamaha R15 V4 Racing Blue with traction control, quick shifter, USD front forks, and showroom-condition fairings.',
      photos: [PHOTO_R15],
      verified: false,
      status: 'active',
      ownerId: 'usr-seed-karthik',
      sellerName: 'Karthik Subramanian',
      sellerInitials: 'KS',
      sellerPhone: '+91 98401 77819',
      views: 143,
      inquiriesCount: 6,
      createdAt: '2026-12-06T09:10:00.000Z',
      updatedAt: now,
    },
  ];

  return {
    users: [seedSeller],
    listings,
    inquiries: [],
    records: createSeedRecords(now),
  };
}

let cachedDb: DatabaseSchema | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export function loadDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      if (Array.isArray(parsed.users) && Array.isArray(parsed.listings)) {
        const rawRecords = Array.isArray(parsed.records)
          ? parsed.records
          : createSeedRecords(new Date().toISOString());
        cachedDb = {
          users: parsed.users,
          listings: parsed.listings,
          inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
          records: rawRecords.map(normalizeStoredRecord),
        };
        return cachedDb;
      }
    } catch {
      // Fall back to fresh seed if JSON is corrupt
    }
  }

  cachedDb = createInitialDb();
  fs.writeFileSync(DB_FILE, JSON.stringify(cachedDb, null, 2), 'utf8');
  return cachedDb;
}

export async function initDb(): Promise<DatabaseSchema> {
  const localDb = loadDb();
  if (!isAppsScriptConfigured()) {
    return localDb;
  }

  const remoteDb = await loadFromAppsScript();
  if (
    remoteDb &&
    (remoteDb.records.length > 0 ||
      remoteDb.listings.length > 0 ||
      remoteDb.users.length > 0)
  ) {
    const rawRecords = remoteDb.records.length > 0 ? remoteDb.records : localDb.records;
    const normalizedRecords = rawRecords.map(normalizeStoredRecord);
    const merged: DatabaseSchema = {
      users: remoteDb.users.length > 0 ? remoteDb.users : localDb.users,
      listings: remoteDb.listings.length > 0 ? remoteDb.listings : localDb.listings,
      inquiries: remoteDb.inquiries,
      records: normalizedRecords,
    };
    cachedDb = merged;
    await fsp.writeFile(DB_FILE, JSON.stringify(merged, null, 2), 'utf8');
    if (JSON.stringify(rawRecords) !== JSON.stringify(normalizedRecords)) {
      await syncToAppsScript(merged);
    }
    return merged;
  }

  // First connection to an empty Google Sheet: populate initial tabs and seed rows
  await syncToAppsScript(localDb);
  return localDb;
}

export async function saveDb(nextDb: DatabaseSchema): Promise<void> {
  cachedDb = nextDb;
  const payload = JSON.stringify(nextDb, null, 2);
  writeQueue = writeQueue.then(async () => {
    await fsp.mkdir(DATA_DIR, { recursive: true });
    const tempFile = `${DB_FILE}.${crypto.randomUUID()}.tmp`;
    await fsp.writeFile(tempFile, payload, 'utf8');
    await fsp.rename(tempFile, DB_FILE);
    await syncToAppsScript(nextDb);
  });
  return writeQueue;
}

export function toPublicUser(user: StoredUser): UserPublic {
  return {
    id: user.id,
    fullName: user.fullName,
    mobile: user.mobile,
    ...(user.email ? { email: user.email } : {}),
    city: user.city,
    initials: user.initials,
    createdAt: user.createdAt,
  };
}
