'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, Shield, Building2, Send, CheckCircle2, Ticket,
  HelpCircle, Search, Clock, PhoneCall, FileText, ChevronDown,
  ChevronUp, MessageSquare, AlertCircle, Sparkles
} from 'lucide-react';

type SupportTab = 'open' | 'tickets' | 'faqs';

interface UserTicket {
  id: string;
  contact: 'admin' | 'merchant';
  category: string;
  issueType: string;
  bookingId: string;
  subject: string;
  message: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
}

const BOOKING_CATEGORIES = [
  'Travel (Bus / Train / Metro / Flight / Cab)',
  'Stays (Hotel / Resort / Villa / Hostel)',
  'Entertainment (Cinema / Concerts / Events)',
  'Sports & Gaming (Turf / Cricket / Badminton)',
  'Dining & Wellness (Restaurant / Salon / Doctor)',
  'Religious Places (Darshan / Pooja)',
  'Equipment & Space Rentals',
  'Personal Services',
];

const ISSUE_TYPES = [
  'Refund / Payment',
  'Cancel / Reschedule',
  'Venue / Operator Issue',
  'Ticket / QR Missing',
];

const FAQ_GROUPS: { group: string; items: { q: string; a: string }[] }[] = [
  {
    group: 'Travel',
    items: [
      {
        q: 'My bus/train/flight was cancelled. How do I get a refund?',
        a: 'Cancellations are processed automatically to your original payment method or Bokspot Wallet within 2–4 hours.',
      },
      {
        q: 'Where can I track my live PNR or bus boarding point?',
        a: 'Open Bookings → Track Booking, or use the Live Track link in the Quick Self-Service panel.',
      },
    ],
  },
  {
    group: 'Stays',
    items: [
      {
        q: 'Can I modify check-in dates for my hotel or resort?',
        a: 'Yes, select "Direct Venue / Merchant" in Open Ticket with your Booking ID to request a date shift.',
      },
    ],
  },
  {
    group: 'Events & Cinema',
    items: [
      {
        q: 'I did not receive my cinema or concert QR pass.',
        a: 'Check My Bookings for your digital QR pass, or raise a "Ticket / QR Missing" case for instant resend.',
      },
    ],
  },
  {
    group: 'Temples & Wellness',
    items: [
      {
        q: 'Can I reschedule my Darshan slot or Doctor appointment?',
        a: 'Slot rescheduling depends on venue availability. Contact the merchant directly via Open Ticket at least 2 hours prior.',
      },
    ],
  },
  {
    group: 'Rentals',
    items: [
      {
        q: 'When is the security deposit refunded for equipment or bike rentals?',
        a: 'Security deposits are released immediately upon return inspection at the pickup hub.',
      },
    ],
  },
];

export default function SupportPage() {
  const [activeTab, setActiveTab] = useState<SupportTab>('open');
  const [contactTarget, setContactTarget] = useState<'admin' | 'merchant'>('admin');
  const [bookingCategory, setBookingCategory] = useState(BOOKING_CATEGORIES[0]);
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0]);
  const [bookingId, setBookingId] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [tickets, setTickets] = useState<UserTicket[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const [faqFilter, setFaqFilter] = useState('All');
  const [openFaqKey, setOpenFaqKey] = useState<string | null>('Travel-0');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) {
      showToast('Please enter both subject and message');
      return;
    }
    const newTicket: UserTicket = {
      id: `TKT-${Math.floor(4100 + Math.random() * 900)}`,
      contact: contactTarget,
      category: bookingCategory,
      issueType,
      bookingId: bookingId.trim() || 'N/A',
      subject: subject.trim(),
      message: message.trim(),
      status: 'OPEN',
      createdAt: 'Just now',
    };
    setTickets((prev) => [newTicket, ...prev]);
    setSubject('');
    setMessage('');
    setBookingId('');
    setActiveTab('tickets');
    showToast(`Ticket ${newTicket.id} submitted`);
  };

  const visibleFaqGroups = faqFilter === 'All' ? FAQ_GROUPS : FAQ_GROUPS.filter((g) => g.group === faqFilter);

  return (
    <main className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pt-[112px] md:pt-[124px] pb-16">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-lg">
          <CheckCircle2 size={15} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      <div className="w-full px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center hover:border-[#FF5201] transition-colors"
            >
              <ArrowLeft size={16} />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">Help Center &amp; Resolution Desk</h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-50 text-[#FF5201] text-[10px] font-extrabold border border-orange-200">
                  <Sparkles size={10} /> 55+ Services Covered
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Instant dispute resolution, direct merchant communication, cancellations &amp; live ticket tracking
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Agents Online (~3 min response)
          </div>
        </div>

        {/* Tabs */}
        <div className="inline-flex items-center gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
          {[
            { id: 'open', label: 'Open Ticket', icon: MessageSquare },
            { id: 'tickets', label: `My Tickets (${tickets.length})`, icon: Ticket },
            { id: 'faqs', label: 'Resolved FAQs', icon: HelpCircle },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as SupportTab)}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#FF5201] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon size={14} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Two-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left / Main Area */}
          <div className="lg:col-span-8 xl:col-span-9 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs">
            {/* TAB 1: OPEN TICKET */}
            {activeTab === 'open' && (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <h2 className="text-base font-black">Create New Resolution Case</h2>
                    <p className="text-xs text-slate-500">Select your booking category &amp; issue type for faster SLA routing</p>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    Avg. Wait: 3 mins
                  </span>
                </div>

                {/* Who to contact */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    1. Who do you want to contact?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setContactTarget('admin')}
                      className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                        contactTarget === 'admin'
                          ? 'border-[#FF5201] bg-orange-50/70 dark:bg-orange-950/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${contactTarget === 'admin' ? 'bg-[#FF5201] text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <Shield size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold">BOKSPOT Admin Support</p>
                        <p className="text-[11px] text-slate-500">Payment disputes, instant refunds, platform help</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setContactTarget('merchant')}
                      className={`p-3.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                        contactTarget === 'merchant'
                          ? 'border-[#FF5201] bg-orange-50/70 dark:bg-orange-950/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${contactTarget === 'merchant' ? 'bg-[#FF5201] text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <Building2 size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold">Direct Venue / Merchant</p>
                        <p className="text-[11px] text-slate-500">Slot rescheduling, amenities, timing shifts</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Booking Category & Booking ID */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Booking Category *</label>
                    <select
                      value={bookingCategory}
                      onChange={(e) => setBookingCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold outline-none focus:border-[#FF5201]"
                    >
                      {BOOKING_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Booking / Pass ID (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. BOK-88402"
                      value={bookingId}
                      onChange={(e) => setBookingId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold outline-none focus:border-[#FF5201]"
                    />
                  </div>
                </div>

                {/* Issue Type Chips */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-slate-500">Issue Type</label>
                  <div className="flex flex-wrap gap-2">
                    {ISSUE_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setIssueType(type)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                          issueType === type
                            ? 'bg-orange-50 border-[#FF5201] text-[#FF5201]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Subject & Message */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Subject / Concern Summary *</label>
                  <input
                    type="text"
                    placeholder="e.g. Rescheduling Turf Slot #4, Refund verification for BOK-88402"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold outline-none focus:border-[#FF5201]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Detailed Message *</label>
                  <textarea
                    rows={4}
                    placeholder="Describe your issue with dates, slot numbers, and reason for cancellation or query..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold outline-none focus:border-[#FF5201]"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#FF5201] text-white text-xs font-extrabold inline-flex items-center gap-2 hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Send size={14} />
                  <span>SUBMIT TICKET</span>
                </button>
              </form>
            )}

            {/* TAB 2: MY TICKETS */}
            {activeTab === 'tickets' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <h2 className="text-base font-black">Logged Support Cases</h2>
                    <p className="text-xs text-slate-500">Real-time status updates from our resolution team</p>
                  </div>
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-orange-50 text-[#FF5201]">
                    {tickets.length} Total Cases
                  </span>
                </div>

                {tickets.length === 0 ? (
                  <div className="py-14 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-orange-50 text-[#FF5201] flex items-center justify-center mx-auto">
                      <Ticket size={22} />
                    </div>
                    <p className="text-sm font-black">No active cases</p>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto">
                      All your previous queries have been closed or you haven&apos;t opened any tickets yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('open')}
                      className="px-4 py-2 rounded-xl bg-[#FF5201] text-white text-xs font-extrabold cursor-pointer"
                    >
                      OPEN A CASE
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {tickets.map((t) => (
                      <div key={t.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-slate-500">{t.id}</span>
                            <span className="px-2 py-0.5 rounded-full bg-orange-50 text-[#FF5201] text-[10px] font-bold">
                              {t.issueType}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                              {t.status}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">{t.createdAt}</span>
                        </div>
                        <p className="text-xs font-extrabold">{t.subject}</p>
                        <p className="text-[11px] text-slate-500">{t.category} • Booking: {t.bookingId}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: RESOLVED FAQS */}
            {activeTab === 'faqs' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <h2 className="text-base font-black">Frequently Answered Questions</h2>
                    <p className="text-xs text-slate-500">Instant answers across all 55+ booking categories</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['All', ...FAQ_GROUPS.map((g) => g.group)].map((grp) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setFaqFilter(grp)}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                          faqFilter === grp
                            ? 'bg-orange-50 border-[#FF5201] text-[#FF5201]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600'
                        }`}
                      >
                        {grp}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  {visibleFaqGroups.map((grp) => (
                    <div key={grp.group} className="space-y-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">{grp.group}</h3>
                      {grp.items.map((item, idx) => {
                        const key = `${grp.group}-${idx}`;
                        const isOpen = openFaqKey === key;
                        return (
                          <div key={key} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => setOpenFaqKey(isOpen ? null : key)}
                              className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-extrabold hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                            >
                              <span>{item.q}</span>
                              {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                            </button>
                            {isOpen && (
                              <div className="px-4 pb-3 text-xs text-slate-500 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-2">
                                {item.a}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Sidebar: Quick Self-Service */}
          <aside className="lg:col-span-4 xl:col-span-3 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Quick Self-Service</h3>
              <div className="space-y-2">
                <Link
                  href="/booking/track"
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-[#FF5201] transition-colors text-xs font-bold"
                >
                  <span className="flex items-center gap-2"><Search size={14} className="text-[#FF5201]" /> Track Booking / PNR</span>
                  <span>→</span>
                </Link>
                <Link
                  href="/bookings"
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-[#FF5201] transition-colors text-xs font-bold"
                >
                  <span className="flex items-center gap-2"><FileText size={14} className="text-[#FF5201]" /> Download Invoice / Pass</span>
                  <span>→</span>
                </Link>
                <Link
                  href="/settings"
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-[#FF5201] transition-colors text-xs font-bold"
                >
                  <span className="flex items-center gap-2"><Clock size={14} className="text-[#FF5201]" /> Notification Preferences</span>
                  <span>→</span>
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-orange-200/80 dark:border-orange-900/40 bg-orange-50/60 dark:bg-orange-950/20 p-5 space-y-2">
              <div className="flex items-center gap-2 text-[#FF5201] font-extrabold text-xs">
                <PhoneCall size={14} />
                <span>24/7 Priority Helpline</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Urgent travel or venue lock-out? Call our 24/7 desk at <strong>+91 44 4000 5566</strong>.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
