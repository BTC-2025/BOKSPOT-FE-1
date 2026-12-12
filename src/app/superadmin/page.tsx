'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useBookingFlowStore } from '../../lib/store';
import {
  ArrowLeft, Activity, TrendingUp, Users, IndianRupee,
  Clock, Lock, User, AlertCircle, ShieldCheck, CheckCircle2,
  XCircle, Sliders, Building2, Download, Search, MoreVertical,
  MessageSquare, Send, AlertTriangle, FileText, X, RefreshCw
} from 'lucide-react';

type AdminTab = 'overview' | 'tickets' | 'users' | 'merchants' | 'settings' | 'audit';

interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  phoneVerified: boolean;
  role: 'Customer' | 'Merchant' | 'Staff' | 'Admin';
  status: 'ACTIVE' | 'SUSPENDED';
  lastLogin: string;
  bookingsCount: number;
  joinedDate: string;
  devices: string[];
  ticketsCount: number;
}

interface AdminMerchant {
  id: string;
  name: string;
  owner: string;
  category: string;
  city: string;
  kycStatus: 'VERIFIED' | 'PENDING';
  approvalStatus: 'APPROVED' | 'PENDING' | 'REJECTED';
  commissionRate: number;
  listingsCount: number;
  rating: number;
}

interface TicketMessage {
  sender: 'user' | 'admin' | 'note';
  author: string;
  text: string;
  time: string;
}

interface SupportTicket {
  id: string;
  subject: string;
  customerName: string;
  merchant: string;
  category: 'Refund' | 'Booking' | 'Payment';
  priority: 'Urgent' | 'High' | 'Normal';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  assignedTo: string;
  slaMinutesLeft: number;
  bookingId: string;
  amount: number;
  createdAt: string;
  messages: TicketMessage[];
}

interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  reason: string;
  time: string;
}

const INITIAL_USERS: AdminUser[] = [
  {
    id: 'USR-101',
    name: 'Vishnu Kumar KR',
    email: 'vishnukumar002@bokspot.com',
    phone: '+91 99887 76655',
    phoneVerified: true,
    role: 'Admin',
    status: 'ACTIVE',
    lastLogin: '2 min ago',
    bookingsCount: 14,
    joinedDate: 'Jan 12, 2026',
    devices: ['Chrome on Windows', 'Bokspot Android App'],
    ticketsCount: 0,
  },
  {
    id: 'USR-102',
    name: 'Karthik Subramanian',
    email: 'karthik.travels@gmail.com',
    phone: '+91 98401 22334',
    phoneVerified: true,
    role: 'Merchant',
    status: 'ACTIVE',
    lastLogin: '18 min ago',
    bookingsCount: 0,
    joinedDate: 'Feb 04, 2026',
    devices: ['Safari on macOS'],
    ticketsCount: 1,
  },
  {
    id: 'USR-103',
    name: 'Priya Dharshini',
    email: 'priya.d@gmail.com',
    phone: '+91 94440 55667',
    phoneVerified: true,
    role: 'Customer',
    status: 'ACTIVE',
    lastLogin: '1 hr ago',
    bookingsCount: 9,
    joinedDate: 'Mar 19, 2026',
    devices: ['Bokspot iOS App'],
    ticketsCount: 1,
  },
  {
    id: 'USR-104',
    name: 'Arunachalam S',
    email: 'arun.chennai@yahoo.com',
    phone: '+91 97890 11223',
    phoneVerified: false,
    role: 'Customer',
    status: 'ACTIVE',
    lastLogin: '3 hrs ago',
    bookingsCount: 4,
    joinedDate: 'Apr 02, 2026',
    devices: ['Chrome on Android'],
    ticketsCount: 1,
  },
  {
    id: 'USR-105',
    name: 'Meenakshi Sundaram',
    email: 'meenakshi.stays@gmail.com',
    phone: '+91 98940 77889',
    phoneVerified: true,
    role: 'Merchant',
    status: 'ACTIVE',
    lastLogin: 'Yesterday',
    bookingsCount: 0,
    joinedDate: 'May 11, 2026',
    devices: ['Edge on Windows'],
    ticketsCount: 0,
  },
  {
    id: 'USR-106',
    name: 'Suresh Babu',
    email: 'suresh.support@bokspot.com',
    phone: '+91 90030 44556',
    phoneVerified: true,
    role: 'Staff',
    status: 'ACTIVE',
    lastLogin: '5 min ago',
    bookingsCount: 2,
    joinedDate: 'Jun 01, 2026',
    devices: ['Chrome on Windows'],
    ticketsCount: 0,
  },
];

const INITIAL_MERCHANTS: AdminMerchant[] = [
  {
    id: 'MRC-201',
    name: 'KPN Travels & Coaches',
    owner: 'Karthik Subramanian',
    category: 'Bus',
    city: 'Chennai',
    kycStatus: 'VERIFIED',
    approvalStatus: 'APPROVED',
    commissionRate: 8,
    listingsCount: 18,
    rating: 4.8,
  },
  {
    id: 'MRC-202',
    name: 'Sri Murugan Darshan Seva',
    owner: 'Raghavan Iyer',
    category: 'Religious Places',
    city: 'Madurai',
    kycStatus: 'VERIFIED',
    approvalStatus: 'PENDING',
    commissionRate: 5,
    listingsCount: 4,
    rating: 4.9,
  },
  {
    id: 'MRC-203',
    name: 'Marina Turf & Arena',
    owner: 'Vikramjit Singh',
    category: 'Sports',
    city: 'Chennai',
    kycStatus: 'PENDING',
    approvalStatus: 'PENDING',
    commissionRate: 10,
    listingsCount: 6,
    rating: 4.6,
  },
  {
    id: 'MRC-204',
    name: 'Green Valley Resorts',
    owner: 'Meenakshi Sundaram',
    category: 'Hotels',
    city: 'Coimbatore',
    kycStatus: 'VERIFIED',
    approvalStatus: 'APPROVED',
    commissionRate: 12,
    listingsCount: 11,
    rating: 4.7,
  },
];

const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: 'TKT-4091',
    subject: 'Double deduction on Bus seat booking',
    customerName: 'Priya Dharshini',
    merchant: 'KPN Travels & Coaches',
    category: 'Refund',
    priority: 'Urgent',
    status: 'OPEN',
    assignedTo: 'Suresh Babu',
    slaMinutesLeft: 12,
    bookingId: 'BOK-88241',
    amount: 450,
    createdAt: '8 min ago',
    messages: [
      { sender: 'user', author: 'Priya Dharshini', text: 'UPI debited ₹450 twice for Chennai to Madurai bus.', time: '8 min ago' },
    ],
  },
  {
    id: 'TKT-4090',
    subject: 'Darshan slot time reschedule request',
    customerName: 'Arunachalam S',
    merchant: 'Sri Murugan Darshan Seva',
    category: 'Booking',
    priority: 'High',
    status: 'IN_PROGRESS',
    assignedTo: 'Vishnu Kumar KR',
    slaMinutesLeft: -5,
    bookingId: 'BOK-88190',
    amount: 300,
    createdAt: '35 min ago',
    messages: [
      { sender: 'user', author: 'Arunachalam S', text: 'Need to shift 6 AM slot to 9 AM slot tomorrow.', time: '35 min ago' },
      { sender: 'note', author: 'Vishnu Kumar KR', text: 'Checking slot availability with temple desk.', time: '20 min ago' },
    ],
  },
  {
    id: 'TKT-4088',
    subject: 'Invoice GSTIN not reflecting on PDF',
    customerName: 'Karthik Subramanian',
    merchant: 'Green Valley Resorts',
    category: 'Payment',
    priority: 'Normal',
    status: 'RESOLVED',
    assignedTo: 'Suresh Babu',
    slaMinutesLeft: 45,
    bookingId: 'BOK-87912',
    amount: 3200,
    createdAt: '2 hrs ago',
    messages: [
      { sender: 'user', author: 'Karthik Subramanian', text: 'Please regenerate invoice with company GSTIN.', time: '2 hrs ago' },
      { sender: 'admin', author: 'Suresh Babu', text: 'Updated GSTIN and resent invoice to your email.', time: '1 hr ago' },
    ],
  },
];

const INITIAL_AUDIT: AuditEntry[] = [
  {
    id: 'AUD-901',
    actor: 'Vishnu Kumar KR',
    action: 'Approved Merchant',
    target: 'Green Valley Resorts',
    reason: 'KYC & GSTIN verified',
    time: '1 hr ago',
  },
  {
    id: 'AUD-900',
    actor: 'Suresh Babu',
    action: 'Resolved Ticket',
    target: 'TKT-4088',
    reason: 'Regenerated GST invoice',
    time: '1 hr ago',
  },
];

const LIVE_FEED = [
  { id: '1', text: 'New booking: Bus (Chennai → Madurai) ₹450', time: '2 min ago', type: 'booking' },
  { id: '2', text: 'Merchant signed up: Marina Turf & Arena', time: '9 min ago', type: 'merchant' },
  { id: '3', text: 'Payment failed: UPI timeout on BOK-88245 (₹1,200)', time: '14 min ago', type: 'alert' },
  { id: '4', text: 'Refund processed: ₹450 to Priya Dharshini', time: '22 min ago', type: 'refund' },
];

export default function SuperAdminPage() {
  const { services = [], updateService } = useBookingFlowStore() as any;

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [toast, setToast] = useState<string | null>(null);

  // Shared State
  const [users, setUsers] = useState<AdminUser[]>(INITIAL_USERS);
  const [merchants, setMerchants] = useState<AdminMerchant[]>(INITIAL_MERCHANTS);
  const [tickets, setTickets] = useState<SupportTicket[]>(INITIAL_TICKETS);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>(INITIAL_AUDIT);

  // Overview
  const [healthCheckedAt, setHealthCheckedAt] = useState('Just now');

  // Tickets Drawer & Filters
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketFilterStatus, setTicketFilterStatus] = useState<string>('ALL');
  const [ticketFilterPriority, setTicketFilterPriority] = useState<string>('ALL');
  const [replyText, setReplyText] = useState('');
  const [replyMode, setReplyMode] = useState<'admin' | 'note'>('admin');
  const [resolveModalTicket, setResolveModalTicket] = useState<SupportTicket | null>(null);
  const [resolveNote, setResolveNote] = useState('');

  // Users
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [kebabUserId, setKebabUserId] = useState<string | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<AdminUser | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  // Platform Settings
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceModalOpen, setMaintenanceModalOpen] = useState(false);
  const [maintenanceMsg, setMaintenanceMsg] = useState('Scheduled maintenance tonight 11:00 PM – 11:30 PM IST.');
  const [maintenanceFrom, setMaintenanceFrom] = useState('23:00');
  const [maintenanceTo, setMaintenanceTo] = useState('23:30');
  const [requireVerification, setRequireVerification] = useState(true);
  const [force2FA, setForce2FA] = useState(true);
  const [jwtExpiryDays, setJwtExpiryDays] = useState('7');
  const [defaultCommission, setDefaultCommission] = useState('8');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  const addAudit = (action: string, target: string, reason: string) => {
    setAuditLogs((prev) => [
      {
        id: `AUD-${Math.floor(900 + Math.random() * 900)}`,
        actor: 'Vishnu Kumar KR',
        action,
        target,
        reason,
        time: 'Just now',
      },
      ...prev,
    ]);
  };

  const pendingMerchantsCount = merchants.filter((m) => m.approvalStatus === 'PENDING').length;
  const openTicketsCount = tickets.filter((t) => t.status !== 'RESOLVED').length;
  const resolvedTicketsCount = tickets.filter((t) => t.status === 'RESOLVED').length;
  const resolutionRate = tickets.length > 0 ? Math.round((resolvedTicketsCount / tickets.length) * 100) : 0;

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) || null;
  const selectedUser = users.find((u) => u.id === selectedUserId) || null;

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => {
      if (ticketFilterStatus !== 'ALL' && t.status !== ticketFilterStatus) return false;
      if (ticketFilterPriority !== 'ALL' && t.priority !== ticketFilterPriority) return false;
      return true;
    });
  }, [tickets, ticketFilterStatus, ticketFilterPriority]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false;
      if (userSearch && !u.name.toLowerCase().includes(userSearch.toLowerCase()) && !u.email.toLowerCase().includes(userSearch.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [users, userRoleFilter, userSearch]);

  const handleSendTicketMessage = () => {
    if (!selectedTicket || !replyText.trim()) return;
    setTickets((prev) =>
      prev.map((t) =>
        t.id === selectedTicket.id
          ? {
              ...t,
              status: t.status === 'OPEN' ? 'IN_PROGRESS' : t.status,
              messages: [
                ...t.messages,
                { sender: replyMode, author: 'Vishnu Kumar KR', text: replyText.trim(), time: 'Just now' },
              ],
            }
          : t
      )
    );
    setReplyText('');
    showToast(replyMode === 'note' ? 'Internal note added' : 'Reply sent to customer');
  };

  const handleConfirmResolve = () => {
    if (!resolveModalTicket || !resolveNote.trim()) return;
    setTickets((prev) =>
      prev.map((t) =>
        t.id === resolveModalTicket.id
          ? {
              ...t,
              status: 'RESOLVED',
              messages: [
                ...t.messages,
                { sender: 'note', author: 'Vishnu Kumar KR', text: `Resolved: ${resolveNote.trim()}`, time: 'Just now' },
              ],
            }
          : t
      )
    );
    addAudit('Resolved Ticket', resolveModalTicket.id, resolveNote.trim());
    setResolveModalTicket(null);
    setResolveNote('');
    showToast('Ticket resolved');
  };

  const handleConfirmSuspend = () => {
    if (!suspendTarget || !suspendReason.trim()) return;
    const nextStatus = suspendTarget.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setUsers((prev) =>
      prev.map((u) => (u.id === suspendTarget.id ? { ...u, status: nextStatus } : u))
    );
    addAudit(
      nextStatus === 'SUSPENDED' ? 'Suspended User' : 'Reactivated User',
      suspendTarget.name,
      suspendReason.trim()
    );
    setSuspendTarget(null);
    setSuspendReason('');
    showToast(`User ${nextStatus.toLowerCase()}`);
  };

  const handleMerchantDecision = (merchant: AdminMerchant, decision: 'APPROVED' | 'REJECTED') => {
    setMerchants((prev) =>
      prev.map((m) => (m.id === merchant.id ? { ...m, approvalStatus: decision } : m))
    );
    addAudit(`Merchant ${decision === 'APPROVED' ? 'Approved' : 'Rejected'}`, merchant.name, 'Admin review');
    showToast(`${merchant.name} ${decision.toLowerCase()}`);
  };

  const exportUsersCsv = () => {
    const header = 'ID,Name,Email,Role,Status,PhoneVerified,Bookings,LastLogin\n';
    const rows = filteredUsers
      .map((u) => `${u.id},"${u.name}",${u.email},${u.role},${u.status},${u.phoneVerified},${u.bookingsCount},"${u.lastLogin}"`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bokspot-users.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Users exported to CSV');
  };

  const navTabs: { id: AdminTab; label: string; badge?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'tickets', label: 'Support Tickets', badge: openTicketsCount },
    { id: 'users', label: 'Manage Users', badge: users.length },
    { id: 'merchants', label: 'Merchants', badge: pendingMerchantsCount },
    { id: 'settings', label: 'Platform Settings' },
    { id: 'audit', label: 'Audit Log', badge: auditLogs.length },
  ];

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 pt-[108px] md:pt-[118px] pb-16">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-bold shadow-xl">
          <CheckCircle2 size={15} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-9 h-9 rounded-xl border border-slate-800 bg-slate-900 flex items-center justify-center hover:border-[#FF5201] transition-colors"
            >
              <ArrowLeft size={16} />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">BOKSPOT Admin</h1>
                {maintenanceMode && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-extrabold">
                    MAINTENANCE ON
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">Operations, Support, Merchants &amp; Platform Governance</p>
            </div>
          </div>

          {/* Nav Tabs */}
          <nav className="flex flex-wrap items-center gap-1.5 bg-slate-900 p-1.5 rounded-2xl border border-slate-800">
            {navTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5201] ${
                    isActive
                      ? 'bg-[#FF5201] text-white shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* 1. OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Alerts Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle size={15} className="text-amber-400 shrink-0" />
                <span>1 UPI gateway timeout reported in the last 15 min • {pendingMerchantsCount} merchants awaiting KYC approval</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('merchants')}
                className="text-xs font-extrabold text-amber-300 hover:underline cursor-pointer"
              >
                Review Merchants →
              </button>
            </div>

            {/* Today's Numbers */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                { label: 'Bookings Today', value: '1,284', sub: '+12% vs yesterday', icon: TrendingUp },
                { label: 'Revenue (GMV)', value: '₹6,42,800', sub: 'Today gross', icon: IndianRupee },
                { label: 'Commission Earned', value: '₹51,424', sub: 'Avg 8.0%', icon: Activity },
                { label: 'Failed Payments', value: '14', sub: '1.08% failure rate', icon: AlertCircle },
                { label: 'Pending Refunds', value: '₹4,950', sub: '6 requests', icon: Clock },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="text-[11px] font-bold">{stat.label}</span>
                      <Icon size={14} className="text-[#FF5201]" />
                    </div>
                    <p className="text-xl font-black text-white">{stat.value}</p>
                    <p className="text-[10px] text-slate-400">{stat.sub}</p>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Platform Health + Category Breakdown */}
              <div className="lg:col-span-5 space-y-6">
                <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-black">Platform Health</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setHealthCheckedAt('Just now');
                        showToast('Health metrics refreshed');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-white cursor-pointer"
                    >
                      <RefreshCw size={12} /> {healthCheckedAt}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <p className="text-[10px] text-slate-400 font-bold">Response Time</p>
                      <p className="text-base font-black text-emerald-400 mt-0.5">118ms</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <p className="text-[10px] text-slate-400 font-bold">Error Rate</p>
                      <p className="text-base font-black text-emerald-400 mt-0.5">0.12%</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <p className="text-[10px] text-slate-400 font-bold">Last 24h Uptime</p>
                      <p className="text-base font-black text-white mt-0.5">99.98%</p>
                    </div>
                  </div>
                </div>

                {/* Bookings by Category */}
                <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                  <h2 className="text-sm font-black">Bookings by Category (Today)</h2>
                  {[
                    { name: 'Bus', count: 540, pct: 42 },
                    { name: 'Train', count: 310, pct: 24 },
                    { name: 'Metro', count: 215, pct: 17 },
                    { name: 'Flights', count: 120, pct: 9 },
                    { name: 'Temples & Others', count: 99, pct: 8 },
                  ].map((cat) => (
                    <div key={cat.name} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold">
                        <span>{cat.name}</span>
                        <span className="text-slate-400">{cat.count} ({cat.pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div className="h-full bg-[#FF5201] rounded-full" style={{ width: `${cat.pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Pending Approvals + Live Activity Feed */}
              <div className="lg:col-span-7 space-y-6">
                <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-black">Pending Merchant Approvals ({pendingMerchantsCount})</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('merchants')}
                      className="text-xs font-bold text-[#FF5201] hover:underline cursor-pointer"
                    >
                      View All
                    </button>
                  </div>
                  {merchants.filter((m) => m.approvalStatus === 'PENDING').length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">All merchant applications are reviewed.</p>
                  ) : (
                    <div className="space-y-2">
                      {merchants
                        .filter((m) => m.approvalStatus === 'PENDING')
                        .map((m) => (
                          <div key={m.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800">
                            <div>
                              <p className="text-xs font-extrabold">{m.name}</p>
                              <p className="text-[11px] text-slate-400">{m.category} • {m.city} • KYC: {m.kycStatus}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleMerchantDecision(m, 'APPROVED')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMerchantDecision(m, 'REJECTED')}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-[11px] font-bold cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Live Activity Feed */}
                <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-black">Live Activity Feed</h2>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Live
                    </span>
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {LIVE_FEED.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                        <span className="font-semibold text-slate-200">{ev.text}</span>
                        <span className="text-[10px] text-slate-400 shrink-0 ml-3">{ev.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. SUPPORT TICKETS */}
        {activeTab === 'tickets' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900 border border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={ticketFilterStatus}
                  onChange={(e) => setTicketFilterStatus(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold"
                >
                  <option value="ALL">All Status</option>
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                </select>
                <select
                  value={ticketFilterPriority}
                  onChange={(e) => setTicketFilterPriority(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold"
                >
                  <option value="ALL">All Priority</option>
                  <option value="Urgent">Urgent</option>
                  <option value="High">High</option>
                  <option value="Normal">Normal</option>
                </select>
              </div>
              <div className="text-xs font-bold text-slate-400">
                Resolution Rate: <span className="text-white">{resolutionRate}%</span> ({resolvedTicketsCount}/{tickets.length})
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden divide-y divide-slate-800">
              {filteredTickets.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setSelectedTicketId(t.id)}
                  className="p-4 hover:bg-slate-800/50 transition-colors flex flex-wrap items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono text-slate-400">{t.id}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          t.priority === 'Urgent'
                            ? 'bg-red-500/20 text-red-400'
                            : t.priority === 'High'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {t.priority}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                        {t.category}
                      </span>
                      <span className="text-xs font-extrabold text-white">{t.subject}</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Customer: <span className="text-slate-200">{t.customerName}</span> • Merchant: {t.merchant} • Assigned: {t.assignedTo}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {t.status !== 'RESOLVED' && (
                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                          t.slaMinutesLeft < 0
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {t.slaMinutesLeft < 0
                          ? `Overdue ${Math.abs(t.slaMinutesLeft)}m`
                          : `Due in ${t.slaMinutesLeft}m`}
                      </span>
                    )}
                    {t.status !== 'RESOLVED' ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setResolveModalTicket(t);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[#FF5201] text-white text-xs font-bold cursor-pointer"
                      >
                        Resolve
                      </button>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 text-[11px] font-bold">
                        Resolved
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 3. MANAGE USERS */}
        {activeTab === 'users' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900 border border-slate-800">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <Search size={14} className="text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search name or email..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="bg-transparent text-xs outline-none w-full"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold"
                  >
                    <option value="ALL">All Users ({users.length})</option>
                    <option value="Customer">Customer</option>
                    <option value="Merchant">Merchant</option>
                    <option value="Staff">Staff</option>
                    <option value="Admin">Admin</option>
                  </select>
                  <button
                    type="button"
                    onClick={exportUsersCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 text-xs font-bold hover:bg-slate-700 cursor-pointer"
                  >
                    <Download size={13} /> CSV
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-visible divide-y divide-slate-800">
                {filteredUsers.map((u) => (
                  <div
                    key={u.id}
                    onClick={() => setSelectedUserId(u.id)}
                    className={`p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-800/40 ${
                      selectedUserId === u.id ? 'bg-slate-800/60' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold">{u.name}</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                          {u.role}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            u.status === 'ACTIVE'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-red-500/20 text-red-400'
                          }`}
                        >
                          {u.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {u.email} • Last login: {u.lastLogin} • Bookings: {u.bookingsCount} • Phone: {u.phoneVerified ? 'Verified' : 'Unverified'}
                      </p>
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setKebabUserId(kebabUserId === u.id ? null : u.id);
                        }}
                        className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
                      >
                        <MoreVertical size={15} />
                      </button>
                      {kebabUserId === u.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 mt-1 w-44 rounded-xl bg-slate-950 border border-slate-800 shadow-xl z-20 py-1 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setKebabUserId(null);
                              showToast(`Password reset link sent to ${u.email}`);
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-slate-800 cursor-pointer"
                          >
                            Reset Password
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setKebabUserId(null);
                              showToast(`Forced logout for ${u.name}`);
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-slate-800 cursor-pointer"
                          >
                            Force Logout
                          </button>
                          {u.role !== 'Admin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setKebabUserId(null);
                                setSuspendTarget(u);
                              }}
                              className="w-full text-left px-3 py-2 text-red-400 hover:bg-red-500/10 cursor-pointer"
                            >
                              {u.status === 'ACTIVE' ? 'Suspend User' : 'Reactivate User'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Panel: Selected User Details */}
            <div className="lg:col-span-4 p-5 rounded-2xl bg-slate-900 border border-slate-800 h-fit">
              {!selectedUser ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Select a user row to view bookings, devices &amp; activity.
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-black">{selectedUser.name}</h3>
                    <p className="text-xs text-slate-400">{selectedUser.email}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <p className="text-[10px] text-slate-400">Bookings</p>
                      <p className="font-black text-base">{selectedUser.bookingsCount}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <p className="text-[10px] text-slate-400">Tickets</p>
                      <p className="font-black text-base">{selectedUser.ticketsCount}</p>
                    </div>
                  </div>
                  <div className="text-xs space-y-1">
                    <p className="text-slate-400 font-bold">Devices</p>
                    {selectedUser.devices.map((d) => (
                      <p key={d} className="text-slate-200">• {d}</p>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400">Joined: {selectedUser.joinedDate}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. MERCHANTS APPROVAL */}
        {activeTab === 'merchants' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden divide-y divide-slate-800">
            {merchants.map((m) => (
              <div key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold">{m.name}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-300">
                      {m.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        m.approvalStatus === 'APPROVED'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : m.approvalStatus === 'PENDING'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-red-500/20 text-red-400'
                      }`}
                    >
                      {m.approvalStatus}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Owner: {m.owner} • {m.city} • KYC: {m.kycStatus} • Commission: {m.commissionRate}%
                  </p>
                </div>
                {m.approvalStatus === 'PENDING' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleMerchantDecision(m, 'APPROVED')}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMerchantDecision(m, 'REJECTED')}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* 5. PLATFORM SETTINGS */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <h2 className="text-sm font-black">General &amp; Maintenance</h2>
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                <div>
                  <p className="text-xs font-bold">Maintenance Mode</p>
                  <p className="text-[11px] text-slate-400">Admins can still access while public site is paused</p>
                </div>
                <AdminToggle
                  checked={maintenanceMode}
                  onChange={() => setMaintenanceModalOpen(true)}
                />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                <div>
                  <p className="text-xs font-bold">Require Business Verification</p>
                  <p className="text-[11px] text-slate-400">Merchants must pass KYC before listing</p>
                </div>
                <AdminToggle
                  checked={requireVerification}
                  onChange={(v) => {
                    setRequireVerification(v);
                    showToast(`Business verification ${v ? 'enabled' : 'disabled'}`);
                  }}
                />
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
              <h2 className="text-sm font-black">Security &amp; Commission</h2>
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                <div>
                  <p className="text-xs font-bold">Force 2FA for Admins</p>
                  <p className="text-[11px] text-slate-400">Mandatory two-step verification</p>
                </div>
                <AdminToggle
                  checked={force2FA}
                  onChange={(v) => {
                    setForce2FA(v);
                    showToast(`Admin 2FA ${v ? 'enabled' : 'disabled'}`);
                  }}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">JWT Session Expiry (Days)</label>
                  <input
                    type="number"
                    value={jwtExpiryDays}
                    onChange={(e) => setJwtExpiryDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Default Commission (%)</label>
                  <input
                    type="number"
                    value={defaultCommission}
                    onChange={(e) => setDefaultCommission(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 6. AUDIT LOG */}
        {activeTab === 'audit' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden divide-y divide-slate-800">
            {auditLogs.map((log) => (
              <div key={log.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <p className="font-extrabold text-white">
                    {log.actor} <span className="text-[#FF5201]">{log.action}</span> → {log.target}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Reason: {log.reason}</p>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">{log.time}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* TICKET SLIDE-OVER DRAWER */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/60 flex justify-end">
          <div className="w-full max-w-lg bg-slate-900 border-l border-slate-800 h-full flex flex-col">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-xs font-mono text-slate-400">{selectedTicket.id} • {selectedTicket.bookingId}</p>
                <h3 className="text-sm font-black">{selectedTicket.subject}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicketId(null)}
                className="p-2 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>Amount: <strong>₹{selectedTicket.amount}</strong></span>
              <button
                type="button"
                onClick={() => {
                  addAudit('Approved Refund', selectedTicket.bookingId, `₹${selectedTicket.amount} via ${selectedTicket.id}`);
                  showToast(`Refund ₹${selectedTicket.amount} approved`);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
              >
                Approve Refund ₹{selectedTicket.amount}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {selectedTicket.messages.map((m, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl text-xs ${
                    m.sender === 'note'
                      ? 'bg-amber-500/10 border border-amber-500/30 text-amber-200'
                      : m.sender === 'admin'
                      ? 'bg-[#FF5201]/15 border border-[#FF5201]/30 ml-6'
                      : 'bg-slate-950 border border-slate-800 mr-6'
                  }`}
                >
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                    <span className="font-bold">{m.author} {m.sender === 'note' ? '(Internal Note)' : ''}</span>
                    <span>{m.time}</span>
                  </div>
                  <p>{m.text}</p>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-slate-800 space-y-2">
              <div className="flex gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setReplyMode('admin')}
                  className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${replyMode === 'admin' ? 'bg-[#FF5201] text-white' : 'bg-slate-800 text-slate-400'}`}
                >
                  Reply
                </button>
                <button
                  type="button"
                  onClick={() => setReplyMode('note')}
                  className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${replyMode === 'note' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                >
                  Internal Note
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={replyMode === 'note' ? 'Add internal note...' : 'Write reply to customer...'}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={handleSendTicketMessage}
                  className="px-3.5 py-2 rounded-xl bg-[#FF5201] text-white text-xs font-bold cursor-pointer"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RESOLVE TICKET MODAL */}
      {resolveModalTicket && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-black">Resolve {resolveModalTicket.id}</h3>
            <textarea
              rows={3}
              placeholder="Enter short resolution note (required)..."
              value={resolveNote}
              onChange={(e) => setResolveNote(e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setResolveModalTicket(null);
                  setResolveNote('');
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!resolveNote.trim()}
                onClick={handleConfirmResolve}
                className="px-3.5 py-2 rounded-xl bg-[#FF5201] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Confirm Resolve
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUSPEND USER MODAL */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-black">
              {suspendTarget.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'} {suspendTarget.name}
            </h3>
            <textarea
              rows={3}
              placeholder="Mandatory reason (logged in Audit Log)..."
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSuspendTarget(null);
                  setSuspendReason('');
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!suspendReason.trim()}
                onClick={handleConfirmSuspend}
                className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAINTENANCE MODE CONFIRM MODAL */}
      {maintenanceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-black">
              {maintenanceMode ? 'Disable Maintenance Mode?' : 'Enable Maintenance Mode?'}
            </h3>
            <p className="text-xs text-slate-400">
              Public booking site will show maintenance notice. <strong>Admins can still access</strong> the dashboard.
            </p>
            <textarea
              rows={2}
              value={maintenanceMsg}
              onChange={(e) => setMaintenanceMsg(e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs outline-none"
            />
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">From</label>
                <input
                  type="time"
                  value={maintenanceFrom}
                  onChange={(e) => setMaintenanceFrom(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">To</label>
                <input
                  type="time"
                  value={maintenanceTo}
                  onChange={(e) => setMaintenanceTo(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMaintenanceModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !maintenanceMode;
                  setMaintenanceMode(next);
                  setMaintenanceModalOpen(false);
                  addAudit(next ? 'Enabled Maintenance Mode' : 'Disabled Maintenance Mode', 'Public Site', maintenanceMsg);
                  showToast(`Maintenance mode ${next ? 'enabled' : 'disabled'}`);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#FF5201] text-white text-xs font-bold cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function AdminToggle({ checked, onChange }: { checked: boolean; onChange: (val: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        checked ? 'bg-[#FF5201]' : 'bg-slate-700'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}
