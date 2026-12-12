'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  User, Bell, Sliders, Wrench, Users, CreditCard, Shield,
  ArrowLeft, Check, CheckCircle2, Camera, Mail, Phone, Lock,
  Trash2, Sun, Moon, Globe, MapPin, Calculator, ArrowUp, ArrowDown,
  Eye, EyeOff, Radio, Clock, Sparkles, ChevronRight, AlertTriangle, Calendar, ChevronLeft
} from 'lucide-react';
import { useUIStore, useUserStore, useLocationStore, ALL_CITIES } from '../../lib/store';

type SectionId =
  | 'profile'
  | 'notifications'
  | 'preferences'
  | 'tools'
  | 'travellers'
  | 'payments'
  | 'privacy';

interface SidePanelIconItem {
  id: string;
  label: string;
  visible: boolean;
}

const DEFAULT_SIDE_ICONS: SidePanelIconItem[] = [
  { id: 'calendar', label: 'Calendar', visible: true },
  { id: 'calculator', label: 'Calculator', visible: true },
  { id: 'contacts', label: 'Contacts', visible: true },
  { id: 'hotkeys', label: 'Keyboard & Hotkeys', visible: true },
  { id: 'notes', label: 'Notes & Tasks', visible: true },
  { id: 'tasks', label: 'Tasks', visible: true },
];

export default function SettingsPage() {
  const { theme, setTheme } = useUIStore();
  const { user, setUser, logout } = useUserStore();
  const { city, setCity } = useLocationStore();

  const [mounted, setMounted] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>('profile');
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 1. Profile State
  const [fullName, setFullName] = useState(user?.fullName || 'Vishnu Kumar KR');
  const [email, setEmail] = useState((user?.email || 'vishnukumar002@bnxmail.com').replace(/\s+/g, '').toLowerCase());
  const [phone, setPhone] = useState(user?.phone || '+91 99887 76655');
  const [phoneVerified, setPhoneVerified] = useState(true);
  const [otpInput, setOtpInput] = useState('');
  const [showOtpBox, setShowOtpBox] = useState(false);
  const [loginMethod, setLoginMethod] = useState<'Google' | 'OTP' | 'Password'>('Google');
  const [dob, setDob] = useState('1998-08-15');
  const [showDobCalendar, setShowDobCalendar] = useState(false);
  const [gender, setGender] = useState('Male');
  const [emergencyContact, setEmergencyContact] = useState('+91 94440 11223');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  // 4. Notifications State (Instant Save)
  const [notifBookingConfirm, setNotifBookingConfirm] = useState(true);
  const [notifReminders, setNotifReminders] = useState(true);
  const [reminderLeadTime, setReminderLeadTime] = useState('1h');
  const [notifPriceDrop, setNotifPriceDrop] = useState(true);
  const [notifCancellation, setNotifCancellation] = useState(true);
  const [notifRefunds, setNotifRefunds] = useState(true);
  const [channelWhatsapp, setChannelWhatsapp] = useState(true);
  const [channelSms, setChannelSms] = useState(true);
  const [channelEmail, setChannelEmail] = useState(false);
  const [channelPush, setChannelPush] = useState(true);
  const [promoAlerts, setPromoAlerts] = useState(false);
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(false);
  const [quietStart, setQuietStart] = useState('22:00');
  const [quietEnd, setQuietEnd] = useState('07:00');

  // 5. Preferences State (Instant Save)
  const [language, setLanguage] = useState('English');
  const [showLangMenu, setShowLangMenu] = useState(false);
  const [defaultCity, setDefaultCity] = useState(city || 'Chennai');
  const [showCityMenu, setShowCityMenu] = useState(false);
  const [citySearch, setCitySearch] = useState('');
  const [defaultCategory, setDefaultCategory] = useState('Travel');
  const [showCategoryMenu, setShowCategoryMenu] = useState(false);
  const [numberFormat, setNumberFormat] = useState<'indian' | 'standard'>('indian');
  const [timeFormat, setTimeFormat] = useState<'12h' | '24h'>('12h');
  const [distanceUnit, setDistanceUnit] = useState<'km' | 'mi'>('km');
  const [seatPreference, setSeatPreference] = useState('Window / Lower');
  const [showSeatMenu, setShowSeatMenu] = useState(false);
  const [autoApplyCoupon, setAutoApplyCoupon] = useState(true);

  // 6. Tools (Side Panel) State (Instant Save)
  const [gstSlab, setGstSlab] = useState<'5' | '12' | '18' | '28'>('18');
  const [gstMode, setGstMode] = useState<'inclusive' | 'exclusive'>('exclusive');
  const [decimalPlaces, setDecimalPlaces] = useState<'0' | '2'>('2');
  const [tapeAutoSave, setTapeAutoSave] = useState(true);
  const [calendarWeekStart, setCalendarWeekStart] = useState<'Sunday' | 'Monday'>('Monday');
  const [enableHotkeys, setEnableHotkeys] = useState(true);
  const [autoArchiveTasks, setAutoArchiveTasks] = useState(false);
  const [sideIcons, setSideIcons] = useState<SidePanelIconItem[]>(DEFAULT_SIDE_ICONS);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem('bokspot_user_settings_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.language) setLanguage(parsed.language);
        if (parsed.defaultCategory) setDefaultCategory(parsed.defaultCategory);
        if (parsed.numberFormat) setNumberFormat(parsed.numberFormat);
        if (parsed.timeFormat) setTimeFormat(parsed.timeFormat);
        if (parsed.distanceUnit) setDistanceUnit(parsed.distanceUnit);
        if (parsed.seatPreference) setSeatPreference(parsed.seatPreference);
        if (typeof parsed.autoApplyCoupon === 'boolean') setAutoApplyCoupon(parsed.autoApplyCoupon);
        if (parsed.gstSlab) setGstSlab(parsed.gstSlab);
        if (parsed.gstMode) setGstMode(parsed.gstMode);
        if (parsed.decimalPlaces) setDecimalPlaces(parsed.decimalPlaces);
        if (typeof parsed.tapeAutoSave === 'boolean') setTapeAutoSave(parsed.tapeAutoSave);
        if (parsed.calendarWeekStart) setCalendarWeekStart(parsed.calendarWeekStart);
        if (typeof parsed.enableHotkeys === 'boolean') setEnableHotkeys(parsed.enableHotkeys);
        if (typeof parsed.autoArchiveTasks === 'boolean') setAutoArchiveTasks(parsed.autoArchiveTasks);
        if (Array.isArray(parsed.sideIcons)) setSideIcons(parsed.sideIcons);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  const persistPrefs = (patch: Record<string, unknown>, label = 'Saved') => {
    try {
      const existing = JSON.parse(localStorage.getItem('bokspot_user_settings_v1') || '{}');
      localStorage.setItem('bokspot_user_settings_v1', JSON.stringify({ ...existing, ...patch }));
    } catch {
      // ignore
    }
    showToast(label);
  };

  const handleSaveProfile = () => {
    const cleanEmail = email.replace(/\s+/g, '').toLowerCase();
    setEmail(cleanEmail);
    if (user) {
      setUser({ ...user, fullName, email: cleanEmail, phone });
    }
    showToast('Profile updated successfully');
  };

  const handleVerifyOtp = () => {
    if (otpInput.trim().length >= 4) {
      setPhoneVerified(true);
      setShowOtpBox(false);
      setOtpInput('');
      showToast('Phone number verified');
    } else {
      showToast('Enter a valid 4+ digit OTP');
    }
  };

  const moveIcon = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sideIcons.length) return;
    const next = [...sideIcons];
    [next[index], next[target]] = [next[target], next[index]];
    setSideIcons(next);
    persistPrefs({ sideIcons: next }, 'Side panel order updated');
  };

  const toggleIconVisibility = (id: string) => {
    const next = sideIcons.map((item) =>
      item.id === id ? { ...item, visible: !item.visible } : item
    );
    setSideIcons(next);
    persistPrefs({ sideIcons: next }, 'Side panel visibility updated');
  };

  const sections: {
    id: SectionId;
    label: string;
    desc: string;
    icon: typeof User;
    phase2?: boolean;
  }[] = [
    { id: 'profile', label: 'Profile', desc: 'Name, email, phone & login', icon: User },
    { id: 'notifications', label: 'Notifications', desc: 'Channels, alerts & quiet hours', icon: Bell },
    { id: 'preferences', label: 'Preferences', desc: 'Language, city, theme & format', icon: Sliders },
    { id: 'tools', label: 'Tools (Side Panel)', desc: 'Calculator, tape & PNR alerts', icon: Wrench },
    { id: 'travellers', label: 'Saved People', desc: 'Family, guests & co-travellers', icon: Users, phase2: true },
    { id: 'payments', label: 'Payments', desc: 'UPI, cards, wallet & GST', icon: CreditCard, phase2: true },
    { id: 'privacy', label: 'Privacy & Support', desc: 'Sessions, 2FA & help', icon: Shield, phase2: true },
  ];

  const selectSection = (id: SectionId) => {
    setActiveSection(id);
    setMobileShowDetail(true);
  };

  if (!mounted) return null;

  return (
    <main className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] pt-[116px] md:pt-[128px] pb-16">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-lg">
          <CheckCircle2 size={15} className="text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      <div className="w-full px-4 sm:px-6 lg:px-8">
        {/* Top Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center hover:border-[#FF5201] transition-colors"
            >
              <ArrowLeft size={16} />
            </Link>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">Settings</h1>
              <p className="text-xs text-slate-500">Manage your account, notifications, preferences &amp; tools</p>
            </div>
          </div>
        </div>

        {/* Two-Pane Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left Pane: Section List */}
          <aside
            className={`md:col-span-4 lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-xs ${
              mobileShowDetail ? 'hidden md:block' : 'block'
            }`}
          >
            <nav className="space-y-1">
              {sections.map((sec) => {
                const Icon = sec.icon;
                const isActive = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => selectSection(sec.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5201] ${
                      isActive
                        ? 'bg-orange-50 dark:bg-orange-950/30 text-[#FF5201] border border-orange-200/80 dark:border-orange-800/50'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-[#FF5201] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        <Icon size={15} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold truncate">{sec.label}</span>
                          {sec.phase2 && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                              Soon
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 truncate">{sec.desc}</p>
                      </div>
                    </div>
                    <ChevronRight size={14} className="md:hidden text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Pane: Content */}
          <section
            className={`md:col-span-8 lg:col-span-9 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs ${
              mobileShowDetail ? 'block' : 'hidden md:block'
            }`}
          >
            {/* Mobile Back Button */}
            <button
              type="button"
              onClick={() => setMobileShowDetail(false)}
              className="md:hidden inline-flex items-center gap-1.5 text-xs font-bold text-[#FF5201] mb-4 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>All Settings</span>
            </button>

            {/* 1. PROFILE */}
            {activeSection === 'profile' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <h2 className="text-base font-black">Profile</h2>
                    <p className="text-xs text-slate-500">Personal details, login method &amp; account security</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    className="px-4 py-2 rounded-xl bg-[#FF5201] text-white text-xs font-extrabold hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>

                {/* Photo + Name */}
                <div className="flex items-center gap-4">
                  <div className="relative w-16 h-16 rounded-2xl bg-orange-100 dark:bg-orange-950/50 flex items-center justify-center text-[#FF5201] font-black text-xl border border-orange-200">
                    {fullName.charAt(0).toUpperCase()}
                    <button
                      type="button"
                      onClick={() => showToast('Photo upload ready')}
                      className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center shadow cursor-pointer"
                      title="Change photo"
                    >
                      <Camera size={11} />
                    </button>
                  </div>
                  <div>
                    <p className="text-sm font-extrabold">{fullName}</p>
                    <p className="text-xs text-slate-500">Bokspot Member</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold outline-none focus:border-[#FF5201]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Email Address</label>
                    <div className="relative">
                      <Mail size={14} className="absolute left-3 top-3 text-slate-400" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value.replace(/\s+/g, '').toLowerCase())}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold outline-none focus:border-[#FF5201]"
                      />
                    </div>
                  </div>
                  <div className="relative">
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Date of Birth</label>
                    <button
                      type="button"
                      onClick={() => setShowDobCalendar(!showDobCalendar)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-left flex items-center justify-between outline-none focus:border-[#FF5201] cursor-pointer"
                    >
                      <span>{dob.split('-').reverse().join(' / ')}</span>
                      <Calendar size={14} className="text-[#FF5201]" />
                    </button>
                    {showDobCalendar && (
                      <DobCalendarPopover
                        value={dob}
                        onChange={(val) => {
                          setDob(val);
                          setShowDobCalendar(false);
                        }}
                        onClose={() => setShowDobCalendar(false)}
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Gender</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold outline-none focus:border-[#FF5201]"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Emergency Contact</label>
                    <input
                      type="tel"
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold outline-none focus:border-[#FF5201]"
                    />
                  </div>
                </div>

                {/* Phone + OTP Verify */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Phone size={14} className="text-slate-500" />
                      <span className="text-xs font-bold">Phone Number</span>
                      {phoneVerified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                          <Check size={10} /> Verified
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200">
                          Unverified
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowOtpBox(!showOtpBox)}
                      className="text-xs font-bold text-[#FF5201] hover:underline cursor-pointer"
                    >
                      {showOtpBox ? 'Cancel' : phoneVerified ? 'Change' : 'Verify via OTP'}
                    </button>
                  </div>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setPhoneVerified(false);
                    }}
                    className="w-full sm:w-72 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none focus:border-[#FF5201]"
                  />
                  {showOtpBox && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="Enter 4-digit OTP"
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        className="w-40 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold outline-none focus:border-[#FF5201]"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                      >
                        Verify OTP
                      </button>
                    </div>
                  )}
                </div>

                {/* Login Method & Password */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <span className="text-xs font-extrabold block">Login Method</span>
                    <div className="flex gap-2">
                      {(['Google', 'OTP', 'Password'] as const).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => {
                            setLoginMethod(method);
                            showToast(`Login method set to ${method}`);
                          }}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            loginMethod === method
                              ? 'bg-orange-50 border-[#FF5201] text-[#FF5201]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600'
                          }`}
                        >
                          {method === 'OTP' ? 'Phone OTP' : method}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <span className="text-xs font-extrabold flex items-center gap-1.5">
                      <Lock size={13} /> Password
                    </span>
                    {loginMethod === 'Google' ? (
                      <p className="text-xs text-slate-500 font-medium py-1.5">
                        Signed in with Google. Password management is handled by your Google account.
                      </p>
                    ) : loginMethod === 'OTP' ? (
                      <p className="text-xs text-slate-500 font-medium py-1.5">
                        Signed in via Phone OTP. No password needed.
                      </p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">Current</label>
                          <input
                            type="password"
                            placeholder="••••••"
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:border-[#FF5201]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">New</label>
                          <input
                            type="password"
                            placeholder="••••••"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:border-[#FF5201]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 mb-1">Confirm</label>
                          <input
                            type="password"
                            placeholder="••••••"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:border-[#FF5201]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Delete Account */}
                <div className="p-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle size={16} className="text-red-600 shrink-0" />
                    <div>
                      <p className="text-xs font-extrabold text-red-700 dark:text-red-400">Delete Account</p>
                      <p className="text-[11px] text-red-600/80">Permanently remove your Bokspot account and data</p>
                    </div>
                  </div>
                  {!showDeleteConfirm ? (
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(true)}
                      className="px-3.5 py-1.5 rounded-xl border border-red-300 text-red-600 text-xs font-bold hover:bg-red-100 cursor-pointer"
                    >
                      Delete Account
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder='Type "DELETE"'
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                        className="w-32 px-2.5 py-1.5 rounded-xl border border-red-300 bg-white dark:bg-slate-900 text-xs font-bold outline-none"
                      />
                      <button
                        type="button"
                        disabled={deleteConfirmText !== 'DELETE'}
                        onClick={() => {
                          setShowDeleteConfirm(false);
                          setDeleteConfirmText('');
                          logout?.();
                          showToast('Account deletion requested');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowDeleteConfirm(false);
                          setDeleteConfirmText('');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. NOTIFICATIONS */}
            {activeSection === 'notifications' && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <h2 className="text-base font-black">Notifications</h2>
                  <p className="text-xs text-slate-500">All toggles save automatically</p>
                </div>

                {/* Alert Types */}
                <div className="space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Booking Alerts</h3>
                  <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold">Booking Confirmation</p>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                          Always On
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">Required so you never miss ticket &amp; slot details</p>
                    </div>
                    <ToggleSwitch checked={true} onChange={() => showToast('Booking confirmation is always on')} />
                  </div>
                  {[
                    { label: 'Trip & Slot Reminders', desc: 'Alerts before departure or appointment', val: notifReminders, set: setNotifReminders },
                    { label: 'Price Drop & Slot Availability', desc: 'Alerts when fares drop or sold-out slots open', val: notifPriceDrop, set: setNotifPriceDrop },
                    { label: 'Cancellation Updates', desc: 'Schedule changes & cancellations', val: notifCancellation, set: setNotifCancellation },
                    { label: 'Refund Updates', desc: 'Refund initiation & bank credit status', val: notifRefunds, set: setNotifRefunds },
                    { label: 'Offers & Promo Alerts', desc: 'Discounts, cashback & seasonal deals', val: promoAlerts, set: setPromoAlerts },
                  ].map((item) => (
                    <div key={item.label} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                      <div>
                        <p className="text-xs font-bold">{item.label}</p>
                        <p className="text-[11px] text-slate-500">{item.desc}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.label === 'Trip & Slot Reminders' && notifReminders && (
                          <select
                            value={reminderLeadTime}
                            onChange={(e) => {
                              setReminderLeadTime(e.target.value);
                              showToast(`Saved: Reminder ${e.target.value} before`);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold outline-none"
                          >
                            <option value="15m">15m before</option>
                            <option value="1h">1h before</option>
                            <option value="3h">3h before</option>
                            <option value="1d">1d before</option>
                          </select>
                        )}
                        <ToggleSwitch
                          checked={item.val}
                          onChange={(v) => {
                            item.set(v);
                            showToast(`Saved: ${item.label} ${v ? 'enabled' : 'disabled'}`);
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Channels */}
                <div className="space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Channels</h3>
                  {!channelWhatsapp && !channelSms && !channelEmail && !channelPush && (
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                      <AlertTriangle size={14} className="shrink-0" />
                      <span>All channels are off. You won&apos;t receive any alerts.</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { label: 'WhatsApp', val: channelWhatsapp, set: setChannelWhatsapp },
                      { label: 'SMS', val: channelSms, set: setChannelSms },
                      { label: 'Email', val: channelEmail, set: setChannelEmail },
                      { label: 'Push Notifications', val: channelPush, set: setChannelPush },
                    ].map((ch) => (
                      <div key={ch.label} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                        <span className="text-xs font-bold">{ch.label}</span>
                        <ToggleSwitch
                          checked={ch.val}
                          onChange={(v) => {
                            ch.set(v);
                            showToast(`${ch.label} ${v ? 'on' : 'off'}`);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quiet Hours */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock size={14} className="text-slate-500" />
                      <div>
                        <p className="text-xs font-bold">Quiet Hours</p>
                        <p className="text-[11px] text-slate-500">Mute non-urgent promo &amp; reminder alerts</p>
                      </div>
                    </div>
                    <ToggleSwitch
                      checked={quietHoursEnabled}
                      onChange={(v) => {
                        setQuietHoursEnabled(v);
                        showToast(`Quiet hours ${v ? 'enabled' : 'disabled'}`);
                      }}
                    />
                  </div>
                  {quietHoursEnabled && (
                    <div className="flex items-center gap-3 pt-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-500">From</span>
                        <input
                          type="time"
                          value={quietStart}
                          onChange={(e) => {
                            setQuietStart(e.target.value);
                            showToast('Quiet hours updated');
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                        />
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-500">To</span>
                        <input
                          type="time"
                          value={quietEnd}
                          onChange={(e) => {
                            setQuietEnd(e.target.value);
                            showToast('Quiet hours updated');
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 5. PREFERENCES */}
            {activeSection === 'preferences' && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <h2 className="text-base font-black">Preferences</h2>
                  <p className="text-xs text-slate-500">Customize language, city, theme &amp; display format</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Language */}
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 relative">
                    <label className="text-xs font-bold flex items-center gap-1.5">
                      <Globe size={14} className="text-slate-500" /> Language
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowLangMenu(!showLangMenu)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center justify-between outline-none focus:border-[#FF5201] cursor-pointer"
                    >
                      <span>
                        {[
                          { id: 'English', label: 'English' },
                          { id: 'Tamil', label: 'தமிழ் (Tamil)' },
                          { id: 'Hindi', label: 'हिन्दी (Hindi)' },
                          { id: 'Telugu', label: 'తెలుగు (Telugu)' },
                          { id: 'Kannada', label: 'ಕನ್ನಡ (Kannada)' },
                          { id: 'Malayalam', label: 'മലയാളം (Malayalam)' },
                        ].find((l) => l.id === language)?.label || language}
                      </span>
                      <ChevronRight size={14} className={`text-slate-400 transition-transform ${showLangMenu ? 'rotate-90 text-[#FF5201]' : ''}`} />
                    </button>
                    {showLangMenu && (
                      <div className="absolute left-4 right-4 top-full mt-1 z-30 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl space-y-0.5">
                        {[
                          { id: 'English', label: 'English' },
                          { id: 'Tamil', label: 'தமிழ் (Tamil)' },
                          { id: 'Hindi', label: 'हिन्दी (Hindi)' },
                          { id: 'Telugu', label: 'తెలుగు (Telugu)' },
                          { id: 'Kannada', label: 'ಕನ್ನಡ (Kannada)' },
                          { id: 'Malayalam', label: 'മലയാളം (Malayalam)' },
                        ].map((lang) => {
                          const active = language === lang.id;
                          return (
                            <button
                              key={lang.id}
                              type="button"
                              onClick={() => {
                                setLanguage(lang.id);
                                setShowLangMenu(false);
                                persistPrefs({ language: lang.id }, `Language: ${lang.id}`);
                              }}
                              className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                                active
                                  ? 'bg-orange-50 dark:bg-orange-950/30 text-[#FF5201]'
                                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              <span>{lang.label}</span>
                              {active && <Check size={13} className="text-[#FF5201]" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Theme */}
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <label className="text-xs font-bold flex items-center gap-1.5">
                      {theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />} Theme
                    </label>
                    <div className="flex gap-2">
                      {(['light', 'dark', 'system'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            if (t === 'system') {
                              const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                              setTheme(prefersDark ? 'dark' : 'light');
                            } else {
                              setTheme(t);
                            }
                            showToast(`Saved: Theme set to ${t}`);
                          }}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold border capitalize cursor-pointer ${
                            theme === t
                              ? 'bg-orange-50 border-[#FF5201] text-[#FF5201]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Default City */}
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 relative">
                    <label className="text-xs font-bold flex items-center gap-1.5">
                      <MapPin size={14} className="text-slate-500" /> Default City
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowCityMenu(!showCityMenu)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center justify-between outline-none focus:border-[#FF5201] cursor-pointer"
                    >
                      <span>{defaultCity}</span>
                      <ChevronRight size={14} className={`text-slate-400 transition-transform ${showCityMenu ? 'rotate-90 text-[#FF5201]' : ''}`} />
                    </button>
                    {showCityMenu && (
                      <div className="absolute left-4 right-4 top-full mt-1 z-30 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 shadow-xl space-y-1.5">
                        <input
                          type="text"
                          placeholder="Search city..."
                          value={citySearch}
                          onChange={(e) => setCitySearch(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:border-[#FF5201]"
                        />
                        <div className="max-h-48 overflow-y-auto space-y-0.5">
                          {(ALL_CITIES || [])
                            .filter((c: string) => c.toLowerCase().includes(citySearch.toLowerCase()))
                            .map((c: string) => {
                              const active = defaultCity === c;
                              return (
                                <button
                                  key={c}
                                  type="button"
                                  onClick={() => {
                                    setDefaultCity(c);
                                    setCity?.(c);
                                    setShowCityMenu(false);
                                    setCitySearch('');
                                    showToast(`Default city: ${c}`);
                                  }}
                                  className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-orange-50 dark:bg-orange-950/30 text-[#FF5201]'
                                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <span>{c}</span>
                                  {active && <Check size={13} className="text-[#FF5201]" />}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Default Category Tab */}
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 relative">
                    <label className="text-xs font-bold flex items-center gap-1.5">
                      <Sparkles size={14} className="text-slate-500" /> Default Category Tab
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowCategoryMenu(!showCategoryMenu)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center justify-between outline-none focus:border-[#FF5201] cursor-pointer"
                    >
                      <span>{defaultCategory}</span>
                      <ChevronRight size={14} className={`text-slate-400 transition-transform ${showCategoryMenu ? 'rotate-90 text-[#FF5201]' : ''}`} />
                    </button>
                    {showCategoryMenu && (
                      <div className="absolute left-4 right-4 top-full mt-1 z-30 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl space-y-0.5">
                        {[
                          'Travel',
                          'Accommodation & Stays',
                          'Entertainment & Events',
                          'Sports & Recreation',
                          'Dining & Lifestyle',
                          'Wellness & Healthcare',
                          'Workspaces',
                          'Religious Places',
                          'Equipment Rentals',
                          'Personal Services',
                        ].map((cat) => {
                          const active = defaultCategory === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                setDefaultCategory(cat);
                                setShowCategoryMenu(false);
                                persistPrefs({ defaultCategory: cat }, `Default tab: ${cat}`);
                              }}
                              className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                                active
                                  ? 'bg-orange-50 dark:bg-orange-950/30 text-[#FF5201]'
                                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              <span>{cat}</span>
                              {active && <Check size={13} className="text-[#FF5201]" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Number Format */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold">Currency &amp; Number Format</p>
                    <p className="text-[11px] text-slate-500">
                      Preview: <span className="font-bold text-slate-700 dark:text-slate-200">{numberFormat === 'indian' ? '₹ 1,25,000.00' : '₹ 125,000.00'}</span>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNumberFormat('indian');
                        persistPrefs({ numberFormat: 'indian' }, 'Format: ₹ 1,00,000');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        numberFormat === 'indian'
                          ? 'bg-orange-50 border-[#FF5201] text-[#FF5201]'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      ₹ 1,00,000 (Lakh/Crore)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNumberFormat('standard');
                        persistPrefs({ numberFormat: 'standard' }, 'Format: ₹ 100,000');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        numberFormat === 'standard'
                          ? 'bg-orange-50 border-[#FF5201] text-[#FF5201]'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      ₹ 100,000
                    </button>
                  </div>
                </div>

                {/* Time Format, Distance Unit & Seat Preference */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <label className="text-xs font-bold block">Time Format</label>
                    <div className="flex gap-2">
                      {(['12h', '24h'] as const).map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => {
                            setTimeFormat(tf);
                            persistPrefs({ timeFormat: tf }, `Time format: ${tf}`);
                          }}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                            timeFormat === tf
                              ? 'bg-orange-50 border-[#FF5201] text-[#FF5201]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600'
                          }`}
                        >
                          {tf === '12h' ? '12h (2:30 PM)' : '24h (14:30)'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <label className="text-xs font-bold block">Distance Unit</label>
                    <div className="flex gap-2">
                      {(['km', 'mi'] as const).map((du) => (
                        <button
                          key={du}
                          type="button"
                          onClick={() => {
                            setDistanceUnit(du);
                            persistPrefs({ distanceUnit: du }, `Distance unit: ${du}`);
                          }}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold border uppercase cursor-pointer ${
                            distanceUnit === du
                              ? 'bg-orange-50 border-[#FF5201] text-[#FF5201]'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600'
                          }`}
                        >
                          {du}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 relative">
                    <label className="text-xs font-bold block">Default Seat / Berth</label>
                    <button
                      type="button"
                      onClick={() => setShowSeatMenu(!showSeatMenu)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold flex items-center justify-between outline-none focus:border-[#FF5201] cursor-pointer"
                    >
                      <span>{seatPreference}</span>
                      <ChevronRight size={14} className={`text-slate-400 transition-transform ${showSeatMenu ? 'rotate-90 text-[#FF5201]' : ''}`} />
                    </button>
                    {showSeatMenu && (
                      <div className="absolute left-4 right-4 top-full mt-1 z-30 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl space-y-0.5">
                        {['Window / Lower', 'Aisle / Upper', 'No Preference'].map((opt) => {
                          const active = seatPreference === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setSeatPreference(opt);
                                setShowSeatMenu(false);
                                persistPrefs({ seatPreference: opt }, `Seat preference: ${opt}`);
                              }}
                              className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                                active
                                  ? 'bg-orange-50 dark:bg-orange-950/30 text-[#FF5201]'
                                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              <span>{opt}</span>
                              {active && <Check size={13} className="text-[#FF5201]" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Auto-Apply Best Coupon */}
                <div className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-xs font-bold">Auto-Apply Best Coupon</p>
                    <p className="text-[11px] text-slate-500">Automatically apply the highest discount promo code at checkout</p>
                  </div>
                  <ToggleSwitch
                    checked={autoApplyCoupon}
                    onChange={(v) => {
                      setAutoApplyCoupon(v);
                      persistPrefs({ autoApplyCoupon: v }, `Auto-apply coupon ${v ? 'on' : 'off'}`);
                    }}
                  />
                </div>
              </div>
            )}

            {/* 6. TOOLS (SIDE PANEL) */}
            {activeSection === 'tools' && (
              <div className="space-y-6">
                <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                  <h2 className="text-base font-black">Tools (Side Panel)</h2>
                  <p className="text-xs text-slate-500">Configure your calculator, tape &amp; side panel icons</p>
                </div>

                {/* Calculator Settings */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-4">
                  <h3 className="text-xs font-extrabold flex items-center gap-1.5">
                    <Calculator size={14} className="text-[#FF5201]" /> Calculator Defaults
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">Default GST Slab</label>
                      <select
                        value={gstSlab}
                        onChange={(e) => {
                          const val = e.target.value as '5' | '12' | '18' | '28';
                          setGstSlab(val);
                          persistPrefs({ gstSlab: val }, `GST Slab: ${val}%`);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold bg-white dark:bg-slate-900"
                      >
                        <option value="5">5% GST</option>
                        <option value="12">12% GST</option>
                        <option value="18">18% GST</option>
                        <option value="28">28% GST</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">GST Mode</label>
                      <select
                        value={gstMode}
                        onChange={(e) => {
                          const val = e.target.value as 'inclusive' | 'exclusive';
                          setGstMode(val);
                          persistPrefs({ gstMode: val }, `GST Mode: ${val}`);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold bg-white dark:bg-slate-900"
                      >
                        <option value="exclusive">Exclusive</option>
                        <option value="inclusive">Inclusive</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">Decimal Places</label>
                      <select
                        value={decimalPlaces}
                        onChange={(e) => {
                          const val = e.target.value as '0' | '2';
                          setDecimalPlaces(val);
                          persistPrefs({ decimalPlaces: val }, `Decimals: ${val}`);
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold bg-white dark:bg-slate-900"
                      >
                        <option value="0">0 (Whole)</option>
                        <option value="2">2 (0.00)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Tool-Specific Controls */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-bold">Calculator Tape Auto-Save</p>
                      <p className="text-[11px] text-slate-500">Automatically save calculation history in side panel</p>
                    </div>
                    <ToggleSwitch
                      checked={tapeAutoSave}
                      onChange={(v) => {
                        setTapeAutoSave(v);
                        persistPrefs({ tapeAutoSave: v }, `Tape auto-save ${v ? 'on' : 'off'}`);
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-bold">Calendar Week Starts On</p>
                      <p className="text-[11px] text-slate-500">First day of the week in Calendar tool</p>
                    </div>
                    <select
                      value={calendarWeekStart}
                      onChange={(e) => {
                        const val = e.target.value as 'Sunday' | 'Monday';
                        setCalendarWeekStart(val);
                        persistPrefs({ calendarWeekStart: val }, `Week starts on ${val}`);
                      }}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold bg-white dark:bg-slate-900"
                    >
                      <option value="Monday">Monday</option>
                      <option value="Sunday">Sunday</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-bold">Keyboard &amp; Hotkeys</p>
                      <p className="text-[11px] text-slate-500">Enable quick keyboard shortcuts for side panel tools</p>
                    </div>
                    <ToggleSwitch
                      checked={enableHotkeys}
                      onChange={(v) => {
                        setEnableHotkeys(v);
                        persistPrefs({ enableHotkeys: v }, `Hotkeys ${v ? 'enabled' : 'disabled'}`);
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-bold">Auto-Archive Completed Tasks</p>
                      <p className="text-[11px] text-slate-500">Move checked items out of active Notes &amp; Tasks list</p>
                    </div>
                    <ToggleSwitch
                      checked={autoArchiveTasks}
                      onChange={(v) => {
                        setAutoArchiveTasks(v);
                        persistPrefs({ autoArchiveTasks: v }, `Auto-archive ${v ? 'on' : 'off'}`);
                      }}
                    />
                  </div>
                </div>

                {/* Side Panel Icons Show/Hide & Reorder */}
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-extrabold">Side Panel Icons (Show / Hide &amp; Reorder)</h3>
                      <p className="text-[11px] text-slate-500">Customize which tools appear on your side dock</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSideIcons(DEFAULT_SIDE_ICONS);
                        persistPrefs({ sideIcons: DEFAULT_SIDE_ICONS }, 'Side panel reset to default');
                      }}
                      className="text-xs font-bold text-[#FF5201] hover:underline cursor-pointer shrink-0"
                    >
                      Reset to default
                    </button>
                  </div>
                  <div className="space-y-2">
                    {sideIcons.map((item, idx) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 transition-opacity ${
                          !item.visible ? 'opacity-50' : ''
                        }`}
                      >
                        <span className={`text-xs font-bold ${!item.visible ? 'line-through text-slate-400' : ''}`}>
                          {item.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => moveIcon(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveIcon(idx, 1)}
                            disabled={idx === sideIcons.length - 1}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleIconVisibility(item.id)}
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              item.visible
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-slate-200 bg-slate-100 text-slate-400'
                            }`}
                            title={item.visible ? 'Hide' : 'Show'}
                          >
                            {item.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* COMING SOON SECTIONS */}
            {(activeSection === 'travellers' || activeSection === 'payments' || activeSection === 'privacy') && (
              <div className="py-16 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/30 text-[#FF5201] flex items-center justify-center mx-auto">
                  {activeSection === 'travellers' && <Users size={22} />}
                  {activeSection === 'payments' && <CreditCard size={22} />}
                  {activeSection === 'privacy' && <Shield size={22} />}
                </div>
                <div>
                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 mb-2">
                    Coming Soon
                  </span>
                  <p className="text-sm font-black">
                    {sections.find((s) => s.id === activeSection)?.label}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {activeSection === 'travellers' && 'Save family, guests & co-travellers for faster booking across all services.'}
                    {activeSection === 'payments' && 'Manage saved UPI IDs, cards, wallet & GSTIN.'}
                    {activeSection === 'privacy' && 'Manage active sessions, 2FA & support tickets.'}
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}

function DobCalendarPopover({
  value,
  onChange,
  onClose,
}: {
  value: string;
  onChange: (val: string) => void;
  onClose: () => void;
}) {
  const [y, m, d] = value.split('-').map(Number);
  const [viewYear, setViewYear] = useState(y || 1998);
  const [viewMonth, setViewMonth] = useState((m || 8) - 1);

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();

  return (
    <div className="absolute left-0 top-full mt-2 z-40 w-72 rounded-3xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 shadow-xl space-y-2.5">
      {/* Top Pill Header */}
      <div className="flex items-center justify-between px-2 py-2 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
        <button
          type="button"
          onClick={() => {
            if (viewMonth === 0) {
              setViewMonth(11);
              setViewYear((yr) => yr - 1);
            } else {
              setViewMonth((mo) => mo - 1);
            }
          }}
          className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center hover:bg-slate-200 transition-colors cursor-pointer"
        >
          <ChevronLeft size={14} />
        </button>
        <span className="text-xs font-extrabold tracking-tight">
          {months[viewMonth]} {viewYear}
        </span>
        <button
          type="button"
          onClick={() => {
            if (viewMonth === 11) {
              setViewMonth(0);
              setViewYear((yr) => yr + 1);
            } else {
              setViewMonth((mo) => mo + 1);
            }
          }}
          className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-700 flex items-center justify-center hover:bg-slate-200 transition-colors cursor-pointer"
        >
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Calendar Grid Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 p-3 space-y-2.5">
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {Array.from({ length: firstDay }).map((_, i) => (
            <span key={`empty-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((dayNum) => {
            const isSelected = viewYear === y && viewMonth === m - 1 && dayNum === d;
            return (
              <button
                key={dayNum}
                type="button"
                onClick={() => {
                  const mm = String(viewMonth + 1).padStart(2, '0');
                  const dd = String(dayNum).padStart(2, '0');
                  onChange(`${viewYear}-${mm}-${dd}`);
                }}
                className={`h-8 w-8 mx-auto rounded-full text-xs font-bold flex items-center justify-center cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-[#FF5201] text-white shadow-md shadow-orange-500/30'
                    : 'hover:bg-orange-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {dayNum}
              </button>
            );
          })}
        </div>

        <div className="flex justify-end pt-1 border-t border-slate-100 dark:border-slate-700">
          <button type="button" onClick={onClose} className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (val: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
        checked ? 'bg-[#FF5201]' : 'bg-slate-300 dark:bg-slate-700'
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
