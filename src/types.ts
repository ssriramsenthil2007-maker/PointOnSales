export type VehicleType = '2w' | '4w';
export type VehicleSubType = 'car' | 'motorcycle' | 'scooter';
export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'Electric';
export type TransmissionType = 'Manual' | 'Automatic / AMT' | 'Manual (6-Speed)' | 'Dual ABS' | 'Automatic' | '6-Speed';
export type ListingStatus = 'active' | 'pending' | 'sold';
export type RecordEntryType = 'sale' | 'vehicle_detail';

export interface UserPublic {
  id: string;
  fullName: string;
  mobile: string;
  email?: string;
  city: string;
  initials: string;
  createdAt: string;
}

export interface VehicleListing {
  id: string;
  code: string;
  type: VehicleType;
  subType?: VehicleSubType;
  brand: string;
  model: string;
  year: number;
  kmDriven: number;
  fuelType: FuelType;
  transmission: string;
  ownership: string;
  rtoLocation: string;
  city: string;
  locality: string;
  price: number;
  description: string;
  photos: string[];
  verified: boolean;
  status: ListingStatus;
  soldAt?: string;
  ownerId: string;
  sellerName: string;
  sellerInitials: string;
  sellerPhone: string;
  views: number;
  inquiriesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleInquiry {
  id: string;
  listingId: string;
  buyerName: string;
  buyerPhone: string;
  message: string;
  createdAt: string;
}

export interface StoredRecord {
  id: string;
  recordType: RecordEntryType;
  referenceNo: string;
  vehicleType: VehicleType;
  brand: string;
  model: string;
  year: number;
  customerName: string;
  customerPhone: string;
  buyerName?: string;
  buyerFatherName?: string;
  buyerAddress?: string;
  buyerPhone?: string;
  buyerLandmark?: string;
  sellerName?: string;
  sellerFatherName?: string;
  sellerAddress?: string;
  sellerPhone?: string;
  sellerLandmark?: string;
  vehiclePrice?: number;
  soldPrice?: number;
  netProfit?: number;
  city: string;
  saleDate: string;
  amount: number;
  notes: string;
  photos: string[];
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}
