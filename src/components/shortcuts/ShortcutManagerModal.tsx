'use client';

import { useShortcutStore, AVAILABLE_SHORTCUTS } from '../../store/useShortcutStore';
import { useEffect, useState } from 'react';

export function ShortcutManagerModal() {
  const { activeShortcuts, shortcutModalOpen, toggleShortcut, setShortcutModalOpen } = useShortcutStore();
  const [mounted, setMounted] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !shortcutModalOpen) return null;

  const currentCount = Array.isArray(activeShortcuts) ? activeShortcuts.length : 0;

  const filtered = AVAILABLE_SHORTCUTS.filter(s =>
    s.label.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[10005] flex items-center justify-center p-4 pt-16 sm:pt-20 font-sans animate-fade-in">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/70 backdrop-blur-md transition-opacity" 
        onClick={() => setShortcutModalOpen(false)}
      />
      
      {/* Modal Dialog Card */}
      <div className="relative w-full max-w-lg bg-white dark:bg-[#0f172a] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[80vh] z-10">
        
        {/* Simple Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Customize Shortcuts</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select 8 shortcuts ({currentCount}/8 selected)
            </p>
          </div>
          <button 
            onClick={() => setShortcutModalOpen(false)}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Search */}
        <div className="px-6 pt-3 pb-2">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search services..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 text-xs focus:border-[#0A3161] outline-none transition-colors"
            />
          </div>
        </div>

        {/* Clean 2-column or 1-column list of items */}
        <div className="px-6 py-2 overflow-y-auto custom-scrollbar flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {filtered.map(item => {
            const isSelected = Array.isArray(activeShortcuts) ? activeShortcuts.includes(item.id) : false;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (!isSelected && currentCount >= 8) {
                    // Replace oldest item seamlessly so user never gets blocked
                    const updated = [...activeShortcuts.slice(1), item.id];
                    useShortcutStore.setState({ activeShortcuts: updated });
                    return;
                  }
                  toggleShortcut(item.id);
                }}
                className={`group flex items-center justify-between min-h-[80px] py-2.5 px-3 rounded-xl text-left border transition-all duration-200 cursor-pointer ${
                  isSelected 
                    ? 'bg-[#0A3161]/10 border-[#0A3161] text-[#0A3161] dark:text-blue-400 shadow-xs' 
                    : 'bg-slate-50/80 dark:bg-slate-900/50 hover:bg-orange-50/40 dark:hover:bg-slate-800/80 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {item.image ? (
                    <div className="relative shrink-0 grid place-items-center h-14 w-14 rounded-2xl bg-gradient-to-b from-white to-slate-50 ring-1 ring-slate-100 shadow-sm">
                      <img
                        src={item.image}
                        alt={item.label}
                        width={56}
                        height={56}
                        className="h-full w-full object-contain object-center p-0.5 mix-blend-multiply transition-transform duration-200 ease-out group-hover:scale-[1.06]"
                      />
                    </div>
                  ) : (
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-[#0A3161] text-white' : 'bg-slate-200/80 dark:bg-slate-800 text-slate-500'
                    }`}>
                      <span className="material-symbols-outlined text-[22px]">{item.icon}</span>
                    </div>
                  )}
                  <span className="text-[15px] font-bold leading-snug line-clamp-2 break-words min-w-0 flex-1">{item.label}</span>
                </div>

                <div className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ml-2 transition-all ${
                  isSelected 
                    ? 'border-[#0A3161] bg-[#0A3161] text-white shadow-2xs' 
                    : 'border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50'
                }`}>
                  {isSelected && (
                    <svg className="w-3 h-3 text-white" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3.5 8.5 6.5 11.5 12.5 5" />
                    </svg>
                  )}
                </div>
              </button>
            );
          })}

          {filtered.length === 0 && (
            <p className="col-span-full text-center py-6 text-xs text-slate-400">No services found</p>
          )}
        </div>

        {/* Clean minimal footer */}
        <div className="sticky bottom-0 z-10 px-6 py-3 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/95 backdrop-blur-sm dark:bg-slate-900/95 flex items-center justify-between">
          <button
            onClick={() => {
              useShortcutStore.setState({ activeShortcuts: ['buses', 'trains', 'flights', 'hotels', 'movies', 'football-turf', 'dining', 'cabs'] });
            }}
            className="text-xs font-semibold text-slate-500 hover:text-[#0A3161] dark:hover:text-blue-400 cursor-pointer"
          >
            Reset Defaults
          </button>
          <button
            onClick={() => setShortcutModalOpen(false)}
            className="px-5 py-2 rounded-xl bg-[#0A3161] hover:bg-[#08284d] text-white font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
}
