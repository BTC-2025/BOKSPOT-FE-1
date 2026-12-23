// Central BOKSPOT Platform-Controlled Standard Cab Rate Card (Single Source of Truth)
// Mirrors Business Portal `cabPlatformRates.ts` so User App & Business Portal use identical versioned tariffs.

export const CAB_RATE_CARD_VERSION = '2026.1';
export const CAB_PLATFORM_GST_PERCENT = 5;
export const CAB_PLATFORM_COMMISSION_PERCENT = 15;

export interface PlatformHourlyPackage {
  id: string;
  label: string;
  hours: number;
  km: number;
  price: number;
}

export interface PlatformTierTariff {
  tierKey: string;
  seats: number;
  luggageBags: number;
  rideNowBaseFare: number;
  rideNowIncludedKm: number;
  rideNowExtraPerKm: number;
  rideNowMinFare: number;
  rideNowFreeWaitMins: number;
  rideNowWaitPerMin: number;
  airportFlatFare: number;
  airportFreeWaitMins: number;
  airportWaitPerHr: number;
  hourlyPackages: PlatformHourlyPackage[];
  extraKmRate: number;
  extraHrRate: number;
  oneWayPerKm: number;
  oneWayMinKm: number;
  roundTripPerKm: number;
  roundTripMinKmPerDay: number;
  driverAllowancePerDay: number;
  nightAllowance: number;
}

export interface PlatformCabAddon {
  id: string;
  name: string;
  price: number;
  pricingType: 'flat' | 'per_day';
  stockType: 'REUSABLE' | 'CONSUMABLE' | 'UNLIMITED';
  defaultMaxStock: number;
}

export const PLATFORM_CAB_ADDONS: PlatformCabAddon[] = [
  { id: 'cab-addon-baby-seat', name: 'Baby / Child Safety Seat', price: 249, pricingType: 'flat', stockType: 'REUSABLE', defaultMaxStock: 3 },
  { id: 'cab-addon-carrier', name: 'Roof Luggage Carrier', price: 299, pricingType: 'flat', stockType: 'REUSABLE', defaultMaxStock: 5 },
  { id: 'cab-addon-pet', name: 'Pet-Friendly Cab', price: 399, pricingType: 'flat', stockType: 'UNLIMITED', defaultMaxStock: 10 },
  { id: 'cab-addon-toll', name: 'All-Inclusive Toll & Airport Parking', price: 450, pricingType: 'flat', stockType: 'UNLIMITED', defaultMaxStock: 10 },
];

export const PLATFORM_TIER_TARIFFS: Record<string, PlatformTierTariff> = {
  Mini: {
    tierKey: 'Mini',
    seats: 4,
    luggageBags: 2,
    rideNowBaseFare: 40,
    rideNowIncludedKm: 2,
    rideNowExtraPerKm: 11,
    rideNowMinFare: 85,
    rideNowFreeWaitMins: 5,
    rideNowWaitPerMin: 2,
    airportFlatFare: 899,
    airportFreeWaitMins: 45,
    airportWaitPerHr: 150,
    hourlyPackages: [
      { id: 'pkg-4-40', label: '4 Hr / 40 KM', hours: 4, km: 40, price: 799 },
      { id: 'pkg-8-80', label: '8 Hr / 80 KM', hours: 8, km: 80, price: 1499 },
      { id: 'pkg-12-120', label: '12 Hr / 120 KM', hours: 12, km: 120, price: 2199 },
    ],
    extraKmRate: 11,
    extraHrRate: 150,
    oneWayPerKm: 12,
    oneWayMinKm: 130,
    roundTripPerKm: 11,
    roundTripMinKmPerDay: 250,
    driverAllowancePerDay: 300,
    nightAllowance: 200,
  },
  Sedan: {
    tierKey: 'Sedan',
    seats: 4,
    luggageBags: 3,
    rideNowBaseFare: 50,
    rideNowIncludedKm: 2,
    rideNowExtraPerKm: 14,
    rideNowMinFare: 100,
    rideNowFreeWaitMins: 5,
    rideNowWaitPerMin: 2,
    airportFlatFare: 1199,
    airportFreeWaitMins: 45,
    airportWaitPerHr: 180,
    hourlyPackages: [
      { id: 'pkg-4-40', label: '4 Hr / 40 KM', hours: 4, km: 40, price: 999 },
      { id: 'pkg-8-80', label: '8 Hr / 80 KM', hours: 8, km: 80, price: 1899 },
      { id: 'pkg-12-120', label: '12 Hr / 120 KM', hours: 12, km: 120, price: 2699 },
    ],
    extraKmRate: 14,
    extraHrRate: 180,
    oneWayPerKm: 15,
    oneWayMinKm: 130,
    roundTripPerKm: 14,
    roundTripMinKmPerDay: 250,
    driverAllowancePerDay: 350,
    nightAllowance: 250,
  },
  SUV: {
    tierKey: 'SUV',
    seats: 6,
    luggageBags: 4,
    rideNowBaseFare: 75,
    rideNowIncludedKm: 2,
    rideNowExtraPerKm: 18,
    rideNowMinFare: 150,
    rideNowFreeWaitMins: 5,
    rideNowWaitPerMin: 3,
    airportFlatFare: 1599,
    airportFreeWaitMins: 45,
    airportWaitPerHr: 220,
    hourlyPackages: [
      { id: 'pkg-4-40', label: '4 Hr / 40 KM', hours: 4, km: 40, price: 1399 },
      { id: 'pkg-8-80', label: '8 Hr / 80 KM', hours: 8, km: 80, price: 2499 },
      { id: 'pkg-12-120', label: '12 Hr / 120 KM', hours: 12, km: 120, price: 3499 },
    ],
    extraKmRate: 18,
    extraHrRate: 220,
    oneWayPerKm: 19,
    oneWayMinKm: 130,
    roundTripPerKm: 18,
    roundTripMinKmPerDay: 250,
    driverAllowancePerDay: 400,
    nightAllowance: 300,
  },
  'MUV / Innova': {
    tierKey: 'MUV / Innova',
    seats: 7,
    luggageBags: 5,
    rideNowBaseFare: 90,
    rideNowIncludedKm: 2,
    rideNowExtraPerKm: 22,
    rideNowMinFare: 190,
    rideNowFreeWaitMins: 5,
    rideNowWaitPerMin: 3,
    airportFlatFare: 1899,
    airportFreeWaitMins: 45,
    airportWaitPerHr: 250,
    hourlyPackages: [
      { id: 'pkg-4-40', label: '4 Hr / 40 KM', hours: 4, km: 40, price: 1699 },
      { id: 'pkg-8-80', label: '8 Hr / 80 KM', hours: 8, km: 80, price: 2999 },
      { id: 'pkg-12-120', label: '12 Hr / 120 KM', hours: 12, km: 120, price: 4199 },
    ],
    extraKmRate: 22,
    extraHrRate: 250,
    oneWayPerKm: 23,
    oneWayMinKm: 130,
    roundTripPerKm: 22,
    roundTripMinKmPerDay: 250,
    driverAllowancePerDay: 450,
    nightAllowance: 350,
  },
  'Luxury Sedan': {
    tierKey: 'Luxury Sedan',
    seats: 4,
    luggageBags: 3,
    rideNowBaseFare: 150,
    rideNowIncludedKm: 2,
    rideNowExtraPerKm: 32,
    rideNowMinFare: 350,
    rideNowFreeWaitMins: 10,
    rideNowWaitPerMin: 5,
    airportFlatFare: 2799,
    airportFreeWaitMins: 60,
    airportWaitPerHr: 400,
    hourlyPackages: [
      { id: 'pkg-4-40', label: '4 Hr / 40 KM', hours: 4, km: 40, price: 2999 },
      { id: 'pkg-8-80', label: '8 Hr / 80 KM', hours: 8, km: 80, price: 5499 },
      { id: 'pkg-12-120', label: '12 Hr / 120 KM', hours: 12, km: 120, price: 7499 },
    ],
    extraKmRate: 32,
    extraHrRate: 400,
    oneWayPerKm: 34,
    oneWayMinKm: 130,
    roundTripPerKm: 32,
    roundTripMinKmPerDay: 250,
    driverAllowancePerDay: 600,
    nightAllowance: 500,
  },
  'EV Cab': {
    tierKey: 'EV Cab',
    seats: 4,
    luggageBags: 3,
    rideNowBaseFare: 45,
    rideNowIncludedKm: 2,
    rideNowExtraPerKm: 13,
    rideNowMinFare: 95,
    rideNowFreeWaitMins: 5,
    rideNowWaitPerMin: 2,
    airportFlatFare: 1099,
    airportFreeWaitMins: 45,
    airportWaitPerHr: 160,
    hourlyPackages: [
      { id: 'pkg-4-40', label: '4 Hr / 40 KM', hours: 4, km: 40, price: 949 },
      { id: 'pkg-8-80', label: '8 Hr / 80 KM', hours: 8, km: 80, price: 1799 },
      { id: 'pkg-12-120', label: '12 Hr / 120 KM', hours: 12, km: 120, price: 2499 },
    ],
    extraKmRate: 13,
    extraHrRate: 160,
    oneWayPerKm: 14,
    oneWayMinKm: 130,
    roundTripPerKm: 13,
    roundTripMinKmPerDay: 250,
    driverAllowancePerDay: 350,
    nightAllowance: 250,
  },
  'Traveller (12+ Seater)': {
    tierKey: 'Traveller (12+ Seater)',
    seats: 12,
    luggageBags: 10,
    rideNowBaseFare: 200,
    rideNowIncludedKm: 4,
    rideNowExtraPerKm: 28,
    rideNowMinFare: 450,
    rideNowFreeWaitMins: 10,
    rideNowWaitPerMin: 5,
    airportFlatFare: 2999,
    airportFreeWaitMins: 60,
    airportWaitPerHr: 350,
    hourlyPackages: [
      { id: 'pkg-4-40', label: '4 Hr / 40 KM', hours: 4, km: 40, price: 2499 },
      { id: 'pkg-8-80', label: '8 Hr / 80 KM', hours: 8, km: 80, price: 4499 },
      { id: 'pkg-12-120', label: '12 Hr / 120 KM', hours: 12, km: 120, price: 6299 },
    ],
    extraKmRate: 28,
    extraHrRate: 350,
    oneWayPerKm: 30,
    oneWayMinKm: 150,
    roundTripPerKm: 28,
    roundTripMinKmPerDay: 250,
    driverAllowancePerDay: 600,
    nightAllowance: 500,
  },
};

export function getPlatformTierTariff(tierName?: string): PlatformTierTariff {
  const s = String(tierName || '').toLowerCase();
  if (s.includes('innova') || s.includes('muv') || s.includes('crysta')) return PLATFORM_TIER_TARIFFS['MUV / Innova'];
  if (s.includes('luxury') || s.includes('bmw') || s.includes('audi') || s.includes('mercedes')) return PLATFORM_TIER_TARIFFS['Luxury Sedan'];
  if (s.includes('traveller') || s.includes('tempo')) return PLATFORM_TIER_TARIFFS['Traveller (12+ Seater)'];
  if (s.includes('ev') || s.includes('electric')) return PLATFORM_TIER_TARIFFS['EV Cab'];
  if (s.includes('suv') || s.includes('ertiga') || s.includes('xuv')) return PLATFORM_TIER_TARIFFS.SUV;
  if (s.includes('mini') || s.includes('hatch') || s.includes('wagon') || s.includes('alto') || s.includes('swift')) return PLATFORM_TIER_TARIFFS.Mini;
  return PLATFORM_TIER_TARIFFS.Sedan;
}

export function computeOwnerPayoutBreakdown(grossFare: number, gstAmount = 0, driverAllowance = 0) {
  const taxableBase = Math.max(0, grossFare - gstAmount);
  const platformCommission = Math.round((taxableBase * CAB_PLATFORM_COMMISSION_PERCENT) / 100);
  const ownerNetEarnings = Math.max(0, taxableBase - platformCommission);
  return {
    customerTotal: grossFare,
    taxableBase,
    gstAmount,
    commissionPercent: CAB_PLATFORM_COMMISSION_PERCENT,
    platformCommission,
    driverPayout: driverAllowance,
    ownerNetEarnings,
  };
}

