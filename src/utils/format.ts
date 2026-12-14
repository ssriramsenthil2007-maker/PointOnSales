import type { VehicleListing } from '../types.ts';

export const HERO_VEHICLES_IMAGE = '/src/assets/images/hero_vehicles_1797224154060.jpg';

export const VEHICLE_PHOTO_ASSETS = {
  creta: '/src/assets/images/car_hyundai_creta_1797224155163.jpg',
  cretaInterior: '/src/assets/images/car_creta_interior_1797224167258.jpg',
  royalEnfield: '/src/assets/images/bike_royal_enfield_1797224155844.jpg',
  swift: '/src/assets/images/car_maruti_swift_1797224155769.jpg',
  activa: '/src/assets/images/scooter_honda_activa_1797224168129.jpg',
  nexon: '/src/assets/images/car_tata_nexon_1797224167869.jpg',
  r15: '/src/assets/images/bike_yamaha_r15_1797224168352.jpg',
} as const;

export const CITY_OPTIONS = [
  'Bengaluru',
  'Mumbai',
  'Delhi NCR',
  'Pune',
  'Hyderabad',
  'Chennai',
] as const;

export const BRAND_OPTIONS = [
  'Maruti Suzuki',
  'Hyundai',
  'Tata',
  'Mahindra',
  'Royal Enfield',
  'Honda',
  'TVS',
  'Yamaha',
] as const;

export const FUEL_OPTIONS = ['Petrol', 'Diesel', 'CNG', 'Electric'] as const;

export const TRANSMISSION_OPTIONS = ['Manual', 'Automatic / AMT'] as const;

export const YEAR_OPTIONS = [2025, 2024, 2023, 2022, 2021, 2020, 2019] as const;

export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString('en-IN')}`;
}

export function formatKm(km: number): string {
  return `${Math.round(km).toLocaleString('en-IN')} km`;
}

export function getListingTitle(listing: Pick<VehicleListing, 'year' | 'brand' | 'model'>): string {
  return `${listing.year} ${listing.brand} ${listing.model}`.trim();
}

export function estimateEmi(price: number): number {
  return Math.max(1200, Math.round(price * 0.0188));
}

export function formatIndianDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function parseINRInput(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '');
  return cleaned ? Number(cleaned) : 0;
}
