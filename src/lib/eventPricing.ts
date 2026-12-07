export type EventVenueMode = 'CLIENT_VENUE' | 'OUR_VENUE';

export interface EventBreakdownInputs {
  pkg: any;
  guestCount: number;
  venueMode: EventVenueMode;
  eventDate: string;
  selectedAddons?: Record<string, boolean>;
  selectedOptionalCharges?: Record<string, boolean>;
  chargeQuantities?: Record<string, number>;
}

export interface EventChargeLine {
  label: string;
  amount: number;
  unit: string;
  unitText: string;
  quantity: number;
}

export interface EventAddonLine {
  id: string;
  name: string;
  price: number;
}

export interface EventBreakdown {
  baseTotal: number;
  rawBase: number;
  baseGuests: number;
  extraGuestsCount: number;
  extraFee: number;
  extraGuestsTotal: number;
  travelTotal: number;
  travelLabel: string;
  addonsTotal: number;
  chosenAddons: EventAddonLine[];
  requiredCharges: EventChargeLine[];
  requiredChargesTotal: number;
  optionalCharges: EventChargeLine[];
  optionalChargesTotal: number;
  grandTotal: number;
  advanceAmount: number;
  advancePct: number;
  balanceDue: number;
  discount: number;
  hasOffer: boolean;
  dealLabel: string;
  eventDate: string;
  isWeekendEvent: boolean;
}

const unitLabel = (unit: string) => {
  if (unit === 'PER_HOUR') return ' / hr';
  if (unit === 'PER_GUEST') return ' / guest';
  if (unit === 'PER_DAY') return ' / day';
  return ' (Flat)';
};

const unitText = (unit: string) => {
  if (unit === 'PER_HOUR') return '/ hr';
  if (unit === 'PER_GUEST') return '/ guest';
  if (unit === 'PER_DAY') return '/ day';
  return 'flat';
};

export function computeEventBreakdown(inputs: EventBreakdownInputs): EventBreakdown {
  const { pkg, guestCount = 0, venueMode = 'CLIENT_VENUE', eventDate = '', selectedAddons = {}, selectedOptionalCharges = {}, chargeQuantities = {} } = inputs;
  const m = pkg?.metadata || {};
  const rawBase = Number(pkg?.price || 45000);
  if (!pkg) {
    return {
      baseTotal: 0, rawBase: 0, baseGuests: 0, extraGuestsCount: 0, extraFee: 0, extraGuestsTotal: 0,
      travelTotal: 0, travelLabel: 'Travel / Outstation charge', addonsTotal: 0, chosenAddons: [],
      requiredCharges: [], requiredChargesTotal: 0,
      optionalCharges: [], optionalChargesTotal: 0,
      grandTotal: 0, advanceAmount: 0, advancePct: 30, balanceDue: 0,
      discount: 0, hasOffer: false, dealLabel: '', eventDate: '', isWeekendEvent: false,
    } as EventBreakdown;
  }
  const offerRate = Number(m.offerRate || 0);
  const hasOffer = offerRate > 0 && offerRate < rawBase;
  const baseTotal = hasOffer ? offerRate : rawBase;
  const baseGuests = Number(m.baseGuestsIncluded || 100);
  const extraFee = Number(m.extraGuestFee || 0);
  const extraGuestsCount = Math.max(0, guestCount - baseGuests);
  const extraGuestsTotal = extraGuestsCount > 0 ? extraGuestsCount * extraFee : 0;
  const travelTotal = venueMode === 'CLIENT_VENUE' ? Number(m.travelCharge || 0) : 0;
  const travelLabel = 'Travel / Outstation charge';
  const addonsList: any[] = Array.isArray(pkg?.addons) && pkg?.addons.length > 0
    ? pkg.addons
    : Array.isArray(m.addons)
      ? m.addons
      : [];
  const chosenAddons: EventAddonLine[] = addonsList
    .filter((a) => Boolean(selectedAddons[a.name]))
    .map((a) => ({ id: a.id || a.name, name: a.name, price: Number(a.price || 0) }));
  const addonsTotal = chosenAddons.reduce((sum, a) => sum + a.price, 0);

  const customChargesList: any[] = Array.isArray(m.customCharges)
    ? m.customCharges.filter((c: any) => String(c.label || '').trim() && Number(c.amount || 0) > 0)
    : [];
  const durHrs = Number(m.eventDurationHours || 12);
  const isWeekendEvent = (() => {
    if (!eventDate) return false;
    const [y, mo, d] = eventDate.split('-').map(Number);
    const day = new Date(y, (mo || 1) - 1, d || 1).getDay();
    return day === 0 || day === 6;
  })();
  const isWeekendCharge = (label: string) => /weekend|peak/i.test(label || '');
  const chargeQty = (c: any) => {
    const key = c.id || c.label || '';
    const fromMap = chargeQuantities?.[key];
    if (fromMap != null) return Number(fromMap);
    if (c.unit === 'PER_GUEST') return guestCount;
    return 1;
  };
  const calcChargeAmt = (c: any) => {
    const amt = Number(c.amount || 0);
    return amt * chargeQty(c);
  };
  const chargeQtyText = (c: any) => {
    const qty = chargeQty(c);
    if (c.unit === 'PER_HOUR') return `${qty} hr${qty !== 1 ? 's' : ''}`;
    if (c.unit === 'PER_DAY') return `${qty} day${qty !== 1 ? 's' : ''}`;
    if (c.unit === 'PER_GUEST') return `${qty} guest${qty !== 1 ? 's' : ''}`;
    return '';
  };
  const requiredCharges: EventChargeLine[] = customChargesList
    .filter((c) => c.required !== false && (!isWeekendCharge(c.label) || isWeekendEvent))
    .map((c) => ({ label: c.label, amount: calcChargeAmt(c), unit: c.unit, unitText: unitText(c.unit), quantity: chargeQty(c) }));
  const requiredChargesTotal = requiredCharges.reduce((s, c) => s + c.amount, 0);
  const optionalCharges: EventChargeLine[] = customChargesList
    .filter((c) => c.required === false && Boolean(selectedOptionalCharges[c.id || c.label]))
    .map((c) => ({ label: c.label, amount: calcChargeAmt(c), unit: c.unit, unitText: unitText(c.unit), quantity: chargeQty(c) }));
  const optionalChargesTotal = optionalCharges.reduce((s, c) => s + c.amount, 0);

  const grandTotal = baseTotal + extraGuestsTotal + travelTotal + addonsTotal + requiredChargesTotal + optionalChargesTotal;
  const advancePct = Number(m.advancePercent || 30);
  const advanceAmount = Math.round((grandTotal * advancePct) / 100);
  const discount = hasOffer ? rawBase - baseTotal : 0;

  return {
    baseTotal, rawBase, baseGuests, extraGuestsCount, extraFee, extraGuestsTotal,
    travelTotal, travelLabel, addonsTotal, chosenAddons,
    requiredCharges, requiredChargesTotal,
    optionalCharges, optionalChargesTotal,
    grandTotal, advanceAmount, advancePct, balanceDue: grandTotal - advanceAmount,
    discount, hasOffer, dealLabel: (pkg.offerBadge || m.offerBadge || ''), eventDate: eventDate || '', isWeekendEvent,
  };
}
