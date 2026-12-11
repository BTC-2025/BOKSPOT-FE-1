'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Journey {
  id: string; // e.g. JN-482910
  title: string;
  createdAt: string;
  bookingIds: string[]; // ordered list of BK-XXXXXX / booking IDs
}

export interface ConnectionWarning {
  legIndex: number;
  type: 'place' | 'gap' | 'order' | 'cancelled';
  message: string;
}

export function generateJourneyId(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `JN-${num}`;
}

export function getNextSuggestions(serviceNameOrCategory: string): { label: string; href: string }[] {
  const s = String(serviceNameOrCategory || '').toLowerCase();
  if (s.includes('flight')) {
    return [
      { label: 'Cab / Taxi Booking', href: '/travel-cabs/cabs' },
      { label: 'Hotel Booking', href: '/stays-accommodation/hotels' },
      { label: 'Co-working Space', href: '/coworking-office/coworking' },
    ];
  }
  if (s.includes('train') || s.includes('bus') || s.includes('metro')) {
    return [
      { label: 'Cab / Taxi Booking', href: '/travel-cabs/cabs' },
      { label: 'Hotel Booking', href: '/stays-accommodation/hotels' },
    ];
  }
  if (s.includes('meeting') || s.includes('coworking') || s.includes('co-working')) {
    return [
      { label: 'Cab / Taxi Booking', href: '/travel-cabs/cabs' },
      { label: 'Flight Booking', href: '/travel-cabs/flights' },
      { label: 'Train Booking', href: '/travel-cabs/trains' },
    ];
  }
  return [
    { label: 'Cab / Taxi Booking', href: '/travel-cabs/cabs' },
    { label: 'Hotel Booking', href: '/stays-accommodation/hotels' },
    { label: 'Restaurant / Dining', href: '/lifestyle-spa/dining' },
  ];
}

export function checkJourneyConnections(legs: any[]): ConnectionWarning[] {
  const warnings: ConnectionWarning[] = [];
  for (let i = 0; i < legs.length; i++) {
    const curr = legs[i];
    if (String(curr?.status || '').toLowerCase() === 'cancelled') {
      warnings.push({
        legIndex: i,
        type: 'cancelled',
        message: `${curr.serviceName || curr.id} is cancelled — check your other connected bookings.`,
      });
    }
    if (i === 0) continue;
    const prev = legs[i - 1];

    // Order check by date
    if (prev?.date && curr?.date && curr.date < prev.date) {
      warnings.push({
        legIndex: i,
        type: 'order',
        message: `Date order: ${curr.date} is earlier than previous booking (${prev.date}).`,
      });
    }

    // Place match check (when both have city)
    const prevCity = String(prev?.city || '').trim().toLowerCase();
    const currCity = String(curr?.city || '').trim().toLowerCase();
    if (prevCity && currCity && prevCity !== currCity) {
      warnings.push({
        legIndex: i,
        type: 'place',
        message: `Place mismatch: previous ends in ${prev.city}, next starts in ${curr.city}.`,
      });
    }
  }
  return warnings;
}

interface JourneyStoreState {
  journeys: Journey[];
  createJourney: (title?: string, initialBookingId?: string) => string;
  addBookingToJourney: (journeyId: string, bookingId: string) => void;
  removeBookingFromJourney: (journeyId: string, bookingId: string) => void;
  deleteJourney: (journeyId: string) => void;
  getJourneyForBooking: (bookingId: string) => Journey | undefined;
}

export const useJourneyStore = create<JourneyStoreState>()(
  persist(
    (set, get) => ({
      journeys: [],
      createJourney: (title = 'My Connected Journey', initialBookingId) => {
        const id = generateJourneyId();
        set((state) => {
          const cleaned = initialBookingId
            ? state.journeys.map((j) => ({
                ...j,
                bookingIds: j.bookingIds.filter((b) => b !== initialBookingId),
              }))
            : state.journeys;
          return {
            journeys: [
              {
                id,
                title: title.trim() || 'My Connected Journey',
                createdAt: new Date().toISOString(),
                bookingIds: initialBookingId ? [initialBookingId] : [],
              },
              ...cleaned,
            ],
          };
        });
        return id;
      },
      addBookingToJourney: (journeyId, bookingId) =>
        set((state) => ({
          journeys: state.journeys.map((j) => {
            const without = j.bookingIds.filter((b) => b !== bookingId);
            if (j.id !== journeyId) return { ...j, bookingIds: without };
            return { ...j, bookingIds: [...without, bookingId] };
          }),
        })),
      removeBookingFromJourney: (journeyId, bookingId) =>
        set((state) => ({
          journeys: state.journeys.map((j) =>
            j.id === journeyId
              ? { ...j, bookingIds: j.bookingIds.filter((b) => b !== bookingId) }
              : j
          ),
        })),
      deleteJourney: (journeyId) =>
        set((state) => ({
          journeys: state.journeys.filter((j) => j.id !== journeyId),
        })),
      getJourneyForBooking: (bookingId) =>
        get().journeys.find((j) => j.bookingIds.includes(bookingId)),
    }),
    { name: 'bokspot-journeys-v1' }
  )
);

