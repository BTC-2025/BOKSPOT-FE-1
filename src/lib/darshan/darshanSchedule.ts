// Pure Temple Darshan schedule logic (no React) — reusable by customer & business apps.

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export interface DarshanSession {
  id: string;
  name: string;
  start: string; // "HH:mm" IST
  end: string;   // "HH:mm" IST
}

export type DayScheduleStatus = 'Regular' | 'Modified' | 'Closed';

export interface WeeklyDayConfig {
  status: DayScheduleStatus;
  sessions: DarshanSession[]; // used when status === 'Modified'
}

export interface DarshanTier {
  id: string;
  name: string;
  price: number;
  maxDevotees: number;
  minAge?: number;
  maxAge?: number;
  requiredIdTypes: string[];
  eligibilityNote: string;
  entryGate?: string;
}

export interface DarshanTimeSlot {
  id: string;
  start: string; // "HH:mm"
  end: string;   // "HH:mm"
  quotaByTier: Record<string, number>;
  disabledTiers?: string[];
  totalCapacity?: number;
}

export type SpecialDateType = '' | 'Closed' | 'Special Timing' | 'Price/Quota Change';

export interface SpecialDateEntry {
  id: string;
  dateFrom: string; // "YYYY-MM-DD"
  dateTo: string;   // "YYYY-MM-DD" or ""
  name: string;
  type: SpecialDateType;
  notice: string;
  bookingsOpenFrom?: string;
  // Special Timing
  customSessions?: DarshanSession[];
  customSlots?: DarshanTimeSlot[];
  // Price/Quota Change
  appliesToAllTiers?: boolean;
  selectedTierIds?: string[];
  priceMode?: 'add_rs' | 'add_pct' | 'set_price';
  priceValue?: number;
  quotaMode?: 'set_n' | 'multiply_x';
  quotaValue?: number;
}

export interface ScheduleStateInput {
  sessions: DarshanSession[];
  openPastMidnight: boolean;
  weeklySchedule: Record<Weekday, WeeklyDayConfig>;
  tiers: DarshanTier[];
  slotMode: 'all' | 'custom';
  sharedSlots: DarshanTimeSlot[];
  weeklySlots: Record<string, DarshanTimeSlot[]>;
  reportingBufferMins: number;
  entryGate: string;
  bookingWindowDays: number;
  cutoffHours: number;
  specialDates: SpecialDateEntry[];
}

export function toMins(t: string): number {
  const [h, m] = (t || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export function minsToTime(mins: number): string {
  const clamped = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getWeekdayForDate(dateStr: string): Weekday {
  const [y, m, day] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, day || 1);
  const map: Weekday[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return map[dt.getDay()] || 'Mon';
}

export function findMatchingSpecialDate(
  dateStr: string,
  specialDates: SpecialDateEntry[]
): SpecialDateEntry | undefined {
  return specialDates.find((sd) => {
    if (!sd.dateFrom || !sd.type) return false;
    const end = sd.dateTo || sd.dateFrom;
    return dateStr >= sd.dateFrom && dateStr <= end;
  });
}

export function slotFitsInSessions(
  slot: DarshanTimeSlot,
  sessions: DarshanSession[],
  openPastMidnight = false
): boolean {
  const sStart = toMins(slot.start);
  const sEnd = toMins(slot.end);
  if (sStart < 0 || sEnd < 0 || sEnd - sStart < 15) return false;
  return sessions.some((ses) => {
    const sesStart = toMins(ses.start);
    let sesEnd = toMins(ses.end);
    if (sesStart < 0 || sesEnd < 0) return false;
    if (openPastMidnight && sesEnd <= sesStart) sesEnd += 1440;
    return sStart >= sesStart && sEnd <= sesEnd;
  });
}

export function getEffectiveSessions(
  dateStr: string,
  state: ScheduleStateInput
): DarshanSession[] {
  const special = findMatchingSpecialDate(dateStr, state.specialDates);
  if (special) {
    if (special.type === 'Closed') return [];
    if (special.type === 'Special Timing') return special.customSessions || [];
  }
  const wd = getWeekdayForDate(dateStr);
  const dayCfg = state.weeklySchedule?.[wd];
  if (dayCfg?.status === 'Closed') return [];
  if (dayCfg?.status === 'Modified') return dayCfg.sessions || [];
  return state.sessions || [];
}

export function getSlotsForDate(
  dateStr: string,
  state: ScheduleStateInput
): { slots: DarshanTimeSlot[]; hiddenCount: number } {
  const special = findMatchingSpecialDate(dateStr, state.specialDates);
  if (special) {
    if (special.type === 'Closed') return { slots: [], hiddenCount: 0 };
    if (special.type === 'Special Timing') {
      return { slots: special.customSlots || [], hiddenCount: 0 };
    }
  }

  const effSessions = getEffectiveSessions(dateStr, state);
  if (effSessions.length === 0) return { slots: [], hiddenCount: 0 };

  const wd = getWeekdayForDate(dateStr);
  const rawSlots =
    state.slotMode === 'custom' && state.weeklySlots[wd]
      ? state.weeklySlots[wd]
      : state.sharedSlots;

  const valid = rawSlots.filter((s) =>
    slotFitsInSessions(s, effSessions, state.openPastMidnight)
  );
  return { slots: valid, hiddenCount: rawSlots.length - valid.length };
}

export function isSlotBookable(
  dateStr: string,
  slot: DarshanTimeSlot,
  state: ScheduleStateInput,
  now: Date = new Date()
): boolean {
  const todayStr = toDateStr(now);
  const maxDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  maxDate.setDate(maxDate.getDate() + (state.bookingWindowDays || 1));
  if (dateStr < todayStr || dateStr > toDateStr(maxDate)) return false;

  const special = findMatchingSpecialDate(dateStr, state.specialDates);
  if (special?.bookingsOpenFrom && todayStr < special.bookingsOpenFrom) {
    return false;
  }

  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = slot.start.split(':').map(Number);
  const slotStart = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0);
  const cutoffMs = (state.cutoffHours || 0) * 3600 * 1000;
  return now.getTime() <= slotStart.getTime() - cutoffMs;
}

export function getNextAvailableSlot(
  state: ScheduleStateInput,
  now: Date = new Date()
): { label: string; dateStr: string; slot: DarshanTimeSlot } | null {
  const todayStr = toDateStr(now);
  const tmr = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tmrStr = toDateStr(tmr);

  const horizon = Math.min(14, Math.max(1, state.bookingWindowDays || 7));
  for (let i = 0; i <= horizon; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const dStr = toDateStr(d);
    const { slots } = getSlotsForDate(dStr, state);
    const sorted = [...slots].sort((a, b) => toMins(a.start) - toMins(b.start));
    for (const slot of sorted) {
      if (isSlotBookable(dStr, slot, state, now)) {
        const dayPrefix =
          dStr === todayStr ? 'Today' : dStr === tmrStr ? 'Tomorrow' : getWeekdayForDate(dStr);
        return {
          label: `${dayPrefix} ${slot.start}–${slot.end}`,
          dateStr: dStr,
          slot,
        };
      }
    }
  }
  return null;
}

export function autoGenerateSlots(params: {
  sessions: DarshanSession[];
  durationMins: number;
  gapMins: number;
  defaultQuota: number;
  tiers: DarshanTier[];
}): DarshanTimeSlot[] {
  const { sessions, durationMins, gapMins, defaultQuota, tiers } = params;
  const generated: DarshanTimeSlot[] = [];

  sessions.forEach((ses, sIdx) => {
    const startM = toMins(ses.start);
    const endM = toMins(ses.end);
    if (startM < 0 || endM <= startM) return;

    let cursor = startM;
    let count = 0;
    while (cursor + durationMins <= endM) {
      const quotaByTier: Record<string, number> = {};
      tiers.forEach((t) => {
        quotaByTier[t.id] = Math.max(1, defaultQuota);
      });
      generated.push({
        id: `auto-${Date.now()}-${sIdx}-${count++}`,
        start: minsToTime(cursor),
        end: minsToTime(cursor + durationMins),
        quotaByTier,
        disabledTiers: [],
      });
      cursor += durationMins + Math.max(0, gapMins);
    }
  });

  return generated;
}

export function validateStep3(state: ScheduleStateInput): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!state.entryGate || state.entryGate.trim().length < 2) {
    errors.entryGate = 'Entry gate / reporting point is required';
  }
  if (state.reportingBufferMins < 0) {
    errors.reportingBufferMins = 'Buffer must be >= 0';
  }
  if (state.bookingWindowDays < 1) {
    errors.bookingWindowDays = 'Booking window must be >= 1 day';
  }
  if (state.cutoffHours < 0) {
    errors.cutoffHours = 'Cutoff must be >= 0 hours';
  }

  const validateList = (
    slots: DarshanTimeSlot[],
    sessions: DarshanSession[],
    key: string,
    label: string
  ) => {
    const sorted = [...slots].sort((a, b) => toMins(a.start) - toMins(b.start));
    for (let i = 0; i < sorted.length; i++) {
      const s = sorted[i];
      const st = toMins(s.start);
      const en = toMins(s.end);
      if (st < 0 || en < 0 || en - st < 15) {
        errors[key] = `${label}: slot must be at least 15 minutes (end > start)`;
        return;
      }
      if (i > 0 && st < toMins(sorted[i - 1].end)) {
        errors[key] = `${label}: overlapping time slots`;
        return;
      }
      if (!slotFitsInSessions(s, sessions, state.openPastMidnight)) {
        errors[key] = `${label}: slot ${s.start}–${s.end} must lie inside a single session`;
        return;
      }
      const disabled = new Set(s.disabledTiers || []);
      let sum = 0;
      for (const tier of state.tiers) {
        if (disabled.has(tier.id)) continue;
        const q = Number(s.quotaByTier?.[tier.id] ?? 0);
        if (!Number.isInteger(q) || q < 1) {
          errors[key] = `${label}: ${tier.name} quota must be an integer >= 1`;
          return;
        }
        if (tier.maxDevotees > q) {
          errors[key] = `${label}: ${tier.name} maxDevotees (${tier.maxDevotees}) > quota (${q})`;
          return;
        }
        sum += q;
      }
      if (s.totalCapacity !== undefined && s.totalCapacity > 0 && sum > s.totalCapacity) {
        errors[key] = `${label}: sum of tier quotas (${sum}) exceeds total capacity (${s.totalCapacity})`;
        return;
      }
    }
  };

  if (state.slotMode === 'all') {
    if (state.sharedSlots.length === 0) {
      errors.sharedSlots = 'Add at least one time slot';
    } else {
      validateList(state.sharedSlots, state.sessions, 'sharedSlots', 'All open days');
    }
  } else {
    let anySlot = false;
    WEEKDAYS.forEach((day) => {
      const cfg = state.weeklySchedule?.[day];
      if (cfg?.status === 'Closed') return;
      const slots = state.weeklySlots[day] || [];
      if (slots.length > 0) anySlot = true;
      const effSessions = cfg?.status === 'Modified' ? cfg.sessions : state.sessions;
      validateList(slots, effSessions, `weeklySlots.${day}`, day);
    });
    if (!anySlot) {
      errors.weeklySlots = 'Add at least one time slot on an open day';
    }
  }

  // Special dates validation (ignore fully empty entries)
  const todayStr = toDateStr(new Date());
  const nonEmptySpecials = state.specialDates.filter(
    (sd) => sd.dateFrom || sd.dateTo || sd.name || sd.type || sd.notice || sd.bookingsOpenFrom
  );
  for (let i = 0; i < nonEmptySpecials.length; i++) {
    const a = nonEmptySpecials[i];
    if (!a.type) {
      errors.specialDates = 'Select a type (Closed, Special Timing, or Price/Quota Change) for each special date';
      break;
    }
    if (!a.dateFrom || !a.name.trim()) {
      errors.specialDates = 'Each special date needs a From date and Name';
      break;
    }
    if (a.dateFrom < todayStr) {
      errors.specialDates = 'Special date cannot be in the past';
      break;
    }
    const aEnd = a.dateTo || a.dateFrom;
    if (aEnd < a.dateFrom) {
      errors.specialDates = 'Special date "To" must be >= "From"';
      break;
    }
    for (let j = i + 1; j < nonEmptySpecials.length; j++) {
      const b = nonEmptySpecials[j];
      if (!b.dateFrom) continue;
      const bEnd = b.dateTo || b.dateFrom;
      if (a.dateFrom <= bEnd && b.dateFrom <= aEnd) {
        errors.specialDates = 'Duplicate or overlapping special dates';
        break;
      }
    }
  }

  return errors;
}

export function getSessionCoverageWarnings(
  day: Weekday,
  state: ScheduleStateInput
): string[] {
  const cfg = state.weeklySchedule?.[day];
  if (cfg?.status === 'Closed') return [];
  const effSessions = cfg?.status === 'Modified' ? cfg.sessions : state.sessions;
  const rawSlots =
    state.slotMode === 'custom' && state.weeklySlots[day]
      ? state.weeklySlots[day]
      : state.sharedSlots;

  const warnings: string[] = [];
  effSessions.forEach((ses) => {
    const hasSlot = rawSlots.some((s) => slotFitsInSessions(s, [ses], state.openPastMidnight));
    if (!hasSlot) {
      warnings.push(
        `${day}: ${ses.start}-${ses.end} has no slots. Customise ${day} or auto-generate for it.`
      );
    }
  });
  return warnings;
}

