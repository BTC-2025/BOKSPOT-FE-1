'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus, Route, Check, X } from 'lucide-react';
import { useJourneyStore } from '@/store/useJourneyStore';

export function AddToPlanButton({ bookingId }: { bookingId: string }) {
  const { journeys, createJourney, addBookingToJourney, getJourneyForBooking } = useJourneyStore();
  const [open, setOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  if (!bookingId) return null;

  const linkedPlan = getJourneyForBooking(bookingId);

  if (linkedPlan) {
    return (
      <Link
        href="/journeys"
        className="w-full py-2.5 px-4 rounded-xl bg-[#0A3161] hover:bg-[#08264d] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-all"
      >
        <Check size={14} />
        <span>Added to {linkedPlan.title} ({linkedPlan.id}) →</span>
      </Link>
    );
  }

  const handleOpen = () => {
    setShowCreate(journeys.length === 0);
    setOpen(true);
  };

  const handleCreateAndAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim().length >= 3 ? newTitle.trim() : 'My Plan';
    createJourney(title, bookingId);
    setNewTitle('');
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        className="w-full py-3 px-4 rounded-xl bg-[#0A3161] hover:bg-[#08264d] text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
      >
        <Route size={14} />
        <span>+ Add to Connected Point</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-white/10">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-[#0A3161] dark:text-white">
                {showCreate || journeys.length === 0 ? 'Create New Plan' : 'Choose a Plan'}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {!showCreate && journeys.length > 0 ? (
              <div className="space-y-3">
                <div className="max-h-60 overflow-y-auto space-y-2">
                  {journeys.map((j) => (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => {
                        addBookingToJourney(j.id, bookingId);
                        setOpen(false);
                      }}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-[#FF5201] hover:bg-orange-50/40 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{j.title}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {j.id} • {j.bookingIds.length} booking(s)
                        </div>
                      </div>
                      <Plus size={15} className="text-[#FF5201] shrink-0" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreate(true)}
                  className="w-full py-2.5 rounded-xl border border-dashed border-[#0A3161]/40 text-[#0A3161] dark:text-blue-300 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  + Create New Plan Instead
                </button>
              </div>
            ) : (
              <form onSubmit={handleCreateAndAdd} className="space-y-3">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Plan name (e.g. Weekend Schedule)"
                  className="w-full h-10 px-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  autoFocus
                />
                <div className="flex gap-2">
                  {journeys.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowCreate(false)}
                      className="px-4 h-10 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                    >
                      Back
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex-1 h-10 rounded-xl bg-[#FF5201] hover:bg-[#e64900] text-white text-xs font-bold cursor-pointer"
                  >
                    Create Plan & Add Booking
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}

