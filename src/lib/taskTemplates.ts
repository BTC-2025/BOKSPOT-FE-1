import { PersistedBooking } from './store';
import { TaskRecord, useTasksStore } from './tasksStore';

export interface ChecklistTemplate {
  id: string;
  label: string;
  listId: string;
  items: string[];
}

export const CHECKLIST_TEMPLATES: ChecklistTemplate[] = [
  {
    id: 'wedding-planning',
    label: 'Wedding planning',
    listId: 'bookings',
    items: [
      'Confirm venue & decor theme',
      'Finalize catering menu & guest count',
      'Book photographer & videographer',
      'Pay vendor balance amount',
    ],
  },
  {
    id: 'travel-packing',
    label: 'Travel packing',
    listId: 'bookings',
    items: [
      'Carry original ID proof & tickets',
      'Pack chargers & power bank',
      'Web check-in 24 hours before',
      'Confirm cab / station pickup',
    ],
  },
  {
    id: 'pooja-items',
    label: 'Pooja items',
    listId: 'bookings',
    items: [
      'Carry traditional attire & ID proof',
      'Prepare flowers, fruits & coconut',
      'Reach temple 30 mins before slot',
    ],
  },
];

interface AutoTaskSpec {
  key: string;
  title: string;
  dueAt: string | null;
}

function parseBookingDateTime(dateStr?: string, timeStr?: string): Date | null {
  if (!dateStr) return null;
  const parsed = new Date(`${dateStr} ${timeStr || '10:00'}`);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  const fallback = new Date(dateStr);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function offsetIso(base: Date, { days = 0, hours = 0, minutes = 0 }): string {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + days);
  d.setHours(d.getHours() + hours);
  d.setMinutes(d.getMinutes() + minutes);
  return d.toISOString();
}

export function buildAutoTasksForBooking(booking: PersistedBooking): AutoTaskSpec[] {
  const cat = (booking.category || '').toLowerCase();
  const svc = (booking.serviceName || '').toLowerCase();
  const eventDt = parseBookingDateTime(booking.date, booking.time) || new Date();
  const specs: AutoTaskSpec[] = [];

  // 1. Event Organizer
  if (cat.includes('event-organizer') || cat.includes('organizer') || svc.includes('planner')) {
    specs.push({
      key: 'org-venue-theme',
      title: 'Confirm venue and theme with planner',
      dueAt: offsetIso(eventDt, { days: -7 }),
    });
    specs.push({
      key: 'org-guest-count',
      title: 'Final guest count',
      dueAt: offsetIso(eventDt, { days: -3 }),
    });

    const isFullPay = (booking.payMode || '').toLowerCase().includes('full');
    const balance =
      typeof booking.balanceAtVenue === 'number'
        ? booking.balanceAtVenue
        : typeof booking.advancePaid === 'number'
        ? Math.max(0, (booking.amount || 0) - booking.advancePaid)
        : 0;

    if (!isFullPay && balance > 0) {
      specs.push({
        key: 'org-balance',
        title: `Pay balance ₹${balance.toLocaleString('en-IN')}`,
        dueAt: offsetIso(eventDt, { days: -3 }),
      });
    }
  }

  // 2. Transport (flights / trains / buses / metro)
  if (
    cat.includes('flight') ||
    cat.includes('train') ||
    cat.includes('bus') ||
    cat.includes('metro') ||
    cat.includes('travel') ||
    svc.includes('flight') ||
    svc.includes('train') ||
    svc.includes('bus') ||
    svc.includes('metro')
  ) {
    specs.push({
      key: 'transport-checkin',
      title: 'Web check-in / reach station',
      dueAt: offsetIso(eventDt, { hours: -24 }),
    });
    specs.push({
      key: 'transport-id',
      title: 'Carry ID proof',
      dueAt: offsetIso(eventDt, { days: -1 }),
    });
  }

  // 3. Movies / Events
  if (
    cat.includes('movie') ||
    cat.includes('cinema') ||
    cat.includes('concert') ||
    (cat.includes('event') && !cat.includes('organizer'))
  ) {
    specs.push({
      key: 'event-early',
      title: 'Reach venue 30 minutes early',
      dueAt: offsetIso(eventDt, { minutes: -30 }),
    });
  }

  // 4. Temple / Darshan
  if (cat.includes('darshan') || cat.includes('temple') || cat.includes('pooja') || svc.includes('darshan')) {
    specs.push({
      key: 'temple-id',
      title: 'Carry ID proof and offerings',
      dueAt: offsetIso(eventDt, { days: -1 }),
    });
  }

  return specs;
}

export function syncBookingAutoTasks(ownerKey: string, booking: PersistedBooking) {
  const store = useTasksStore.getState();
  const existing = store.getTasks(ownerKey);

  if (booking.status === 'CANCELLED') {
    existing
      .filter((t) => t.bookingId === booking.id && t.source === 'auto')
      .forEach((t) => store.deleteTask(ownerKey, t.id));
    return;
  }

  if (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING') return;

  const specs = buildAutoTasksForBooking(booking);
  const nowIso = new Date().toISOString();

  specs.forEach((spec) => {
    const autoKey = `${booking.id}:${spec.key}`;
    const alreadyExists = existing.some((t) => t.autoKey === autoKey);
    if (alreadyExists) return;

    const record: TaskRecord = {
      id: `gt-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: spec.title,
      notes: `${booking.serviceName} (${booking.ref})`,
      subtasks: [],
      dueAt: spec.dueAt,
      starred: false,
      completed: false,
      completedAt: null,
      repeat: 'none',
      position: 0,
      listId: 'bookings',
      bookingId: booking.id,
      source: 'auto',
      autoKey,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    store.addTask(ownerKey, record);
  });
}

