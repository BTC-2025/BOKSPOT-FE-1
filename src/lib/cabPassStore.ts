'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CabPassPlan {
  id: string;
  title: string;
  price: number;
  validityDays: number;
  totalRides: number;
  eligibleModes: Array<'ride_now' | 'airport' | 'local' | 'outstation'>;
  discountType: 'flat' | 'percent';
  discountValue: number;
  maxDiscountPerRide: number;
  waivesNightAllowance?: boolean;
  tagline: string;
}

export interface ActiveCabPass {
  planId: string;
  title: string;
  remainingRides: number;
  expiresAt: string;
  purchasedAt: string;
}

export const CAB_PASS_PLANS: CabPassPlan[] = [
  {
    id: 'pass-city-saver',
    title: 'City Saver Pass',
    price: 99,
    validityDays: 30,
    totalRides: 10,
    eligibleModes: ['ride_now', 'airport'],
    discountType: 'flat',
    discountValue: 40,
    maxDiscountPerRide: 40,
    tagline: 'Flat ₹40 off on 10 Ride Now & Airport trips (30 days)',
  },
  {
    id: 'pass-pro-traveler',
    title: 'Airport & Outstation Pro',
    price: 199,
    validityDays: 30,
    totalRides: 8,
    eligibleModes: ['airport', 'outstation'],
    discountType: 'percent',
    discountValue: 15,
    maxDiscountPerRide: 150,
    tagline: '15% off (up to ₹150) on 8 Airport & Outstation rides',
  },
  {
    id: 'pass-priority-night',
    title: 'Zero-Night Priority Pass',
    price: 149,
    validityDays: 30,
    totalRides: 12,
    eligibleModes: ['ride_now', 'airport', 'local', 'outstation'],
    discountType: 'flat',
    discountValue: 30,
    maxDiscountPerRide: 30,
    waivesNightAllowance: true,
    tagline: '₹30 off + Night Allowance waived on 12 rides',
  },
];

interface CabPassState {
  activePass: ActiveCabPass | null;
  activatePass: (planId: string) => void;
  redeemPassRide: () => void;
  clearExpired: () => void;
}

export const useCabPassStore = create<CabPassState>()(
  persist(
    (set, get) => ({
      activePass: null,

      activatePass: (planId) => {
        const plan = CAB_PASS_PLANS.find((p) => p.id === planId);
        if (!plan) return;
        const now = new Date();
        const exp = new Date(now.getTime() + plan.validityDays * 86400000);
        set({
          activePass: {
            planId: plan.id,
            title: plan.title,
            remainingRides: plan.totalRides,
            expiresAt: exp.toISOString(),
            purchasedAt: now.toISOString(),
          },
        });
      },

      redeemPassRide: () => {
        const cur = get().activePass;
        if (!cur) return;
        const nextRides = cur.remainingRides - 1;
        set({
          activePass: nextRides > 0 ? { ...cur, remainingRides: nextRides } : null,
        });
      },

      clearExpired: () => {
        const cur = get().activePass;
        if (!cur) return;
        if (new Date(cur.expiresAt).getTime() < Date.now() || cur.remainingRides <= 0) {
          set({ activePass: null });
        }
      },
    }),
    { name: 'bokspot-user-cab-pass-v1' }
  )
);

export function computeCabPassSavings(
  activePass: ActiveCabPass | null,
  rideMode: 'ride_now' | 'airport' | 'local' | 'outstation',
  baseFare: number,
  nightAllowance: number
): { discountAmount: number; label: string | null } {
  if (!activePass || activePass.remainingRides <= 0) return { discountAmount: 0, label: null };
  if (new Date(activePass.expiresAt).getTime() < Date.now()) return { discountAmount: 0, label: null };
  const plan = CAB_PASS_PLANS.find((p) => p.id === activePass.planId);
  if (!plan || !plan.eligibleModes.includes(rideMode)) return { discountAmount: 0, label: null };

  let discount =
    plan.discountType === 'flat'
      ? plan.discountValue
      : Math.round((baseFare * plan.discountValue) / 100);
  discount = Math.min(discount, plan.maxDiscountPerRide, Math.max(0, baseFare - 50));

  if (plan.waivesNightAllowance && nightAllowance > 0) {
    discount += nightAllowance;
  }
  if (discount <= 0) return { discountAmount: 0, label: null };
  return { discountAmount: discount, label: `${plan.title} (-₹${discount})` };
}

