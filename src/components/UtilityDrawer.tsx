'use client';

import { useState, useEffect, useRef } from 'react';
import TasksPanel, { TaskRecord } from './TasksPanel';
import { USE_TASKS_API, useTasksStore } from '../lib/tasksStore';
import {
  X, Calculator, Sparkles, Plus, Trash2, ArrowLeftRight,
  ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ExternalLink, Check, User,
  Search, MoreVertical, Lightbulb, CheckSquare, Trash,
  CalendarDays, Settings, RotateCcw, Share2, Edit3, Sliders,
  CloudSun, Keyboard, FileText, MapPin, ShieldCheck, Mail, Send, CheckCircle2, Bookmark,
  History, Tag, Globe, ArrowUpDown, Delete, GripHorizontal, Move, Hand
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useBookingFlowStore, useUserStore } from '../lib/store';
import { tasksApi, ApiTask } from '../lib/api';

function toTaskRecord(t: ApiTask): TaskRecord {
  return {
    id: t.id,
    title: t.title,
    notes: t.notes ?? '',
    subtasks: [],
    dueAt: t.dueAt ?? null,
    starred: t.starred,
    completed: t.completed,
    completedAt: t.completedAt ?? null,
    repeat: t.repeat || 'none',
    position: t.position ?? 0,
    listId: t.listId ?? 'my-tasks',
    bookingId: t.bookingId ?? null,
    source: t.source === 'auto' ? 'auto' : 'manual',
    autoKey: t.autoKey ?? null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

interface UtilityDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isVendor?: boolean;
  activeTab?: 'beta' | 'calendar' | 'calc' | 'tasks' | 'contacts' | 'gtasks' | 'keyboard' | null;
  setActiveTab?: (tab: 'beta' | 'calendar' | 'calc' | 'tasks' | 'contacts' | 'gtasks' | 'keyboard' | null) => void;
  isSecondaryHeaderVisible?: boolean;
  isMainHeaderVisible?: boolean;
}

interface CompareItem {
  id: string;
  description: string;
  valA: number;
  valB: number;
}

export function UtilityDrawer({
  isOpen,
  onClose,
  isVendor = false,
  activeTab: propActiveTab,
  setActiveTab: propSetActiveTab,
  isSecondaryHeaderVisible = false,
  isMainHeaderVisible = true,
}: UtilityDrawerProps) {
  const { bookings } = useBookingFlowStore();
  const currentMerchant: { merchantName?: string; city?: string } | null = null;
  const [localActiveTab, setLocalActiveTab] = useState<'beta' | 'calendar' | 'calc' | 'tasks' | 'contacts' | 'gtasks' | 'keyboard' | null>(null);
  const [reminderToast, setReminderToast] = useState<string | null>(null);
  const [hasDueReminder, setHasDueReminder] = useState(false);
  const { user, token } = useUserStore();
  const isLoggedIn = Boolean(user && token);
  const ownerKey = user?.id || 'guest';
  const queryClient = useQueryClient();

  const tasksStore = useTasksStore();
  const localTasks = tasksStore.getTasks(ownerKey);
  const taskLists = tasksStore.getLists(ownerKey);
  const activeTaskListId = tasksStore.getActiveListId(ownerKey);

  const { data: apiTasks, isError: isTasksError } = useQuery({
    queryKey: ['customer-tasks'],
    queryFn: tasksApi.list,
    enabled: USE_TASKS_API && isLoggedIn,
    retry: 1,
  });

  const useRemoteTasks = USE_TASKS_API && isLoggedIn && !isTasksError && Array.isArray(apiTasks);
  const gTasks: TaskRecord[] = useRemoteTasks ? apiTasks.map(toTaskRecord) : localTasks;

  useEffect(() => {
    const checkReminders = () => {
      const now = Date.now();
      const dueTasks = gTasks.filter(
        (t) =>
          !t.completed &&
          t.reminderEnabled &&
          t.dueAt &&
          !t.remindedAt &&
          new Date(t.dueAt).getTime() <= now
      );
      if (dueTasks.length === 0) return;

      dueTasks.forEach((t) => {
        if (!useRemoteTasks) {
          tasksStore.updateTask(ownerKey, t.id, { remindedAt: new Date().toISOString() });
        }
        setReminderToast(`Reminder: ${t.title}`);
        setHasDueReminder(true);
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification('BokSpot Task Reminder', { body: t.title });
          } catch {
            // ignore notification errors
          }
        }
      });
    };

    checkReminders();
    const id = window.setInterval(checkReminders, 60000);
    return () => window.clearInterval(id);
  }, [gTasks, ownerKey, useRemoteTasks, tasksStore]);

  const createTaskMutation = useMutation({
    mutationFn: (task: TaskRecord) =>
      tasksApi.create({
        title: task.title,
        dueAt: task.dueAt || undefined,
        starred: task.starred,
        notes: task.notes || undefined,
        listId: task.listId || undefined,
        bookingId: task.bookingId || undefined,
      }),
    onMutate: async (newTask) => {
      await queryClient.cancelQueries({ queryKey: ['customer-tasks'] });
      const prev = queryClient.getQueryData<ApiTask[]>(['customer-tasks']) || [];
      const optimistic: ApiTask = {
        id: newTask.id,
        userId: user?.id || '',
        ownerType: 'CUSTOMER',
        ownerId: user?.id || '',
        listId: newTask.listId ?? null,
        title: newTask.title,
        notes: newTask.notes ?? null,
        dueAt: newTask.dueAt ?? null,
        starred: newTask.starred,
        completed: newTask.completed,
        completedAt: newTask.completedAt ?? null,
        repeat: newTask.repeat,
        position: newTask.position,
        bookingId: newTask.bookingId ?? null,
        source: newTask.source,
        autoKey: newTask.autoKey ?? null,
        createdAt: newTask.createdAt,
        updatedAt: newTask.updatedAt,
      };
      queryClient.setQueryData<ApiTask[]>(['customer-tasks'], [optimistic, ...prev]);
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['customer-tasks'], ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-tasks'] });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<TaskRecord> }) =>
      tasksApi.update(id, {
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        ...(patch.starred !== undefined ? { starred: patch.starred } : {}),
        ...(patch.completed !== undefined ? { completed: patch.completed } : {}),
        ...(patch.dueAt !== undefined ? { dueAt: patch.dueAt } : {}),
      }),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: ['customer-tasks'] });
      const prev = queryClient.getQueryData<ApiTask[]>(['customer-tasks']) || [];
      queryClient.setQueryData<ApiTask[]>(
        ['customer-tasks'],
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                ...(patch.title !== undefined ? { title: patch.title } : {}),
                ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
                ...(patch.starred !== undefined ? { starred: patch.starred } : {}),
                ...(patch.completed !== undefined ? { completed: patch.completed } : {}),
                ...(patch.dueAt !== undefined ? { dueAt: patch.dueAt } : {}),
              }
            : t
        )
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['customer-tasks'], ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-tasks'] });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (id: string) => tasksApi.remove(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ['customer-tasks'] });
      const prev = queryClient.getQueryData<ApiTask[]>(['customer-tasks']) || [];
      queryClient.setQueryData<ApiTask[]>(
        ['customer-tasks'],
        prev.filter((t) => t.id !== id)
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['customer-tasks'], ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-tasks'] });
    },
  });

  const clearCompletedMutation = useMutation({
    mutationFn: () => tasksApi.clearCompleted(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ['customer-tasks'] });
      const prev = queryClient.getQueryData<ApiTask[]>(['customer-tasks']) || [];
      queryClient.setQueryData<ApiTask[]>(
        ['customer-tasks'],
        prev.filter((t) => !t.completed)
      );
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(['customer-tasks'], ctx.prev);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-tasks'] });
    },
  });

  const activeTab = propActiveTab !== undefined ? propActiveTab : localActiveTab;
  const setActiveTab = propSetActiveTab !== undefined ? propSetActiveTab : setLocalActiveTab;

  // Time state for the live red line
  const [now, setNow] = useState(new Date());

  // Notes state (matching bit-tool.com NOTES screenshot)
  const [notesList, setNotesList] = useState<Array<{ id: string; title: string; content: string; date: string }>>([]);
  const [showAddNoteModal, setShowAddNoteModal] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState('');
  const [newNoteContent, setNewNoteContent] = useState('');

  // Contacts state (Global Contacts from bit-tool.com)
  const [searchQuery, setSearchQuery] = useState('');
  const [contactsList, setContactsList] = useState<Array<{ id: string; name: string; email?: string; phone?: string; role?: string }>>([]);
  const [showAddContactModal, setShowAddContactModal] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactPhone, setNewContactPhone] = useState('');
  const [newContactEmail, setNewContactEmail] = useState('');

  // Calculator states
  const [calcInput, setCalcInput] = useState('');
  const [calcOperator, setCalcOperator] = useState('');
  const [calcResult, setCalcResult] = useState<number | null>(null);
  const [calcHistory, setCalcHistory] = useState<string[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState<'₹' | '$'>('₹');
  const [compareMode, setCompareMode] = useState(false);

  // Compare states
  const [compareItems, setCompareItems] = useState<CompareItem[]>([]);
  const [compDesc, setCompDesc] = useState('');
  const [compValA, setCompValA] = useState('');
  const [compValB, setCompValB] = useState('');

  // Calendar states
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonthDate, setCurrentMonthDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Virtual Keyboard states (matching Bit-Tool / BNX tools)
  const [keyboardInput, setKeyboardInput] = useState('');
  const [isShiftActive, setIsShiftActive] = useState(false);
  const [isCapsActive, setIsCapsActive] = useState(false);
  const [copiedKeyboard, setCopiedKeyboard] = useState(false);
  const [isKeyboardDragging, setIsKeyboardDragging] = useState(false);
  const lastActiveElementRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  // Track the most recently focused input/textarea across the page
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
        !target.closest('.keyboard-floating-window')
      ) {
        lastActiveElementRef.current = target as HTMLInputElement | HTMLTextAreaElement;
      }
    };
    document.addEventListener('focusin', handleFocusIn);
    return () => document.removeEventListener('focusin', handleFocusIn);
  }, []);

  const triggerInputEvent = (element: HTMLInputElement | HTMLTextAreaElement, newValue: string) => {
    // React state tracking override
    const prototype = Object.getPrototypeOf(element);
    const valueSetter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
    if (valueSetter) {
      valueSetter.call(element, newValue);
    } else {
      element.value = newValue;
    }
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const handleKeyPress = (char: string) => {
    // 1. If an input/textarea in the page was focused, type directly into it at cursor position
    const target = lastActiveElementRef.current;
    if (target && document.body.contains(target)) {
      target.focus();
      const start = target.selectionStart ?? target.value.length;
      const end = target.selectionEnd ?? target.value.length;
      const currentVal = target.value;
      const nextVal = currentVal.substring(0, start) + char + currentVal.substring(end);
      triggerInputEvent(target, nextVal);
      target.selectionStart = target.selectionEnd = start + char.length;
    }

    // 2. Also record in the virtual keyboard's internal input buffer
    setKeyboardInput((prev) => prev + char);
    if (isShiftActive) setIsShiftActive(false);
  };

  const handleBackspace = () => {
    const target = lastActiveElementRef.current;
    if (target && document.body.contains(target)) {
      target.focus();
      const start = target.selectionStart ?? target.value.length;
      const end = target.selectionEnd ?? target.value.length;
      const currentVal = target.value;
      if (start === end && start > 0) {
        const nextVal = currentVal.substring(0, start - 1) + currentVal.substring(end);
        triggerInputEvent(target, nextVal);
        target.selectionStart = target.selectionEnd = start - 1;
      } else if (start !== end) {
        const nextVal = currentVal.substring(0, start) + currentVal.substring(end);
        triggerInputEvent(target, nextVal);
        target.selectionStart = target.selectionEnd = start;
      }
    }
    setKeyboardInput((prev) => prev.slice(0, -1));
  };

  const handleCopyKeyboard = () => {
    if (!keyboardInput) return;
    navigator.clipboard.writeText(keyboardInput);
    setCopiedKeyboard(true);
    setTimeout(() => setCopiedKeyboard(false), 2000);
  };

  // Beta Ecosystem states
  const [betaSubTab, setBetaSubTab] = useState<'favorites' | 'recent'>('favorites');
  const [baseFilter, setBaseFilter] = useState<'all' | 'public' | 'business'>('all');
  const [isEditingBeta, setIsEditingBeta] = useState(false);
  const [favoriteAppIds, setFavoriteAppIds] = useState<string[]>(['cliks', 'bnxmail', 'bit-tool', 'b2auth']);
  const [recentApps, setRecentApps] = useState<Array<{ id: string; name: string; url: string; icon: string; bg: string; color: string }>>([
    { id: 'bit-tool', name: 'Bit-Tool', url: 'https://bit-tool.com/', icon: 'sliders', bg: 'bg-blue-500/10', color: 'text-[#2563eb]' }
  ]);

  const toggleFavorite = (appId: string) => {
    setFavoriteAppIds((prev) =>
      prev.includes(appId) ? prev.filter(id => id !== appId) : [...prev, appId]
    );
  };

  const handleAppLaunch = (app: { id: string; name: string; url: string; icon: string; bg: string; color: string }) => {
    setRecentApps((prev) => {
      const filtered = prev.filter(a => a.id !== app.id);
      return [app, ...filtered];
    });
    // Close the panel so only the right rail sidebar remains
    setActiveTab(null);
  };

  // Rail Pin Customization State (matching screenshot "EDIT PINS")
  const [isEditingPins, setIsEditingPins] = useState(false);
  const [pinnedToolIds, setPinnedToolIds] = useState<string[]>(['calendar', 'calc', 'contacts']);

  const togglePin = (toolId: string) => {
    setPinnedToolIds((prev) => {
      if (prev.includes(toolId)) {
        if (prev.length <= 1) return prev; // Keep at least one
        return prev.filter(id => id !== toolId);
      } else {
        return [...prev, toolId];
      }
    });
  };

  // Update live red line every 30 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Format date to YYYY-MM-DD
  const formatDateString = (date: Date) => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  // Get customer bookings for selected date
  const selectedDateStr = formatDateString(selectedDate);
  const dailyBookings = bookings.filter((b: any) => {
    return b.date === selectedDateStr;
  });

  // Calculate local timezone string, e.g. "GMT+05:30"
  const getTimezoneOffsetString = () => {
    const offset = -now.getTimezoneOffset();
    const sign = offset >= 0 ? '+' : '-';
    const hours = Math.floor(Math.abs(offset) / 60).toString().padStart(2, '0');
    const minutes = (Math.abs(offset) % 60).toString().padStart(2, '0');
    return `GMT${sign}${hours}:${minutes}`;
  };

  // Calendar timeline configuration
  const startHour = 8; // 8 AM
  const endHour = 20;  // 8 PM (20:00)
  const hourHeight = 64; // px

  const hoursArray = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);

  const formatHourLabel = (h: number) => {
    if (h === 12) return '12 PM';
    return h > 12 ? `${h - 12} PM` : `${h} AM`;
  };

  // Parse time string "10:00 AM" or "02:30 PM" to decimal hours
  const parseTimeToDecimal = (timeStr: string) => {
    const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
    if (!match) return 8;
    let [_, hrStr, minStr, ampm] = match;
    let hr = parseInt(hrStr, 10);
    const min = parseInt(minStr, 10);
    if (ampm.toUpperCase() === 'PM' && hr < 12) hr += 12;
    if (ampm.toUpperCase() === 'AM' && hr === 12) hr = 0;
    return hr + min / 60;
  };



  const handleAddNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim()) return;
    const newNote = {
      id: Math.random().toString(),
      title: newNoteTitle.trim(),
      content: newNoteContent.trim(),
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
    setNotesList((prev) => [newNote, ...prev]);
    setNewNoteTitle('');
    setNewNoteContent('');
    setShowAddNoteModal(false);
  };

  // Calculator logic
  const handleCalcBtn = (val: string) => {
    if (val === 'C' || val === '↺') {
      setCalcInput('');
      setCalcOperator('');
      setCalcResult(null);
      setCalcHistory([]);
    } else if (val === '⌫') {
      setCalcInput((prev) => prev.slice(0, -1));
    } else if (['+', '-', '*', '/'].includes(val)) {
      if (!calcInput && calcResult !== null) {
        setCalcOperator(val);
      } else if (calcInput) {
        const num = parseFloat(calcInput);
        if (calcResult === null) {
          setCalcResult(num);
        } else {
          const res = evaluate(calcResult, num, calcOperator);
          setCalcResult(res);
        }
        setCalcOperator(val);
        setCalcInput('');
      }
    } else if (val === '=') {
      if (calcInput && calcOperator && calcResult !== null) {
        const num = parseFloat(calcInput);
        const res = evaluate(calcResult, num, calcOperator);
        const formula = `${calcResult} ${calcOperator} ${num} = ${res}`;
        setCalcHistory((prev) => [formula, ...prev].slice(0, 8));
        setCalcInput(String(res));
        setCalcResult(null);
        setCalcOperator('');
      }
    } else if (val === '.') {
      if (!calcInput.includes('.')) {
        setCalcInput((prev) => (prev || '0') + '.');
      }
    } else {
      setCalcInput((prev) => (prev === '0' ? val : prev + val));
    }
  };

  const evaluate = (a: number, b: number, op: string): number => {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/': return b !== 0 ? a / b : 0;
      default: return b;
    }
  };

  const handleAddGst = () => {
    if (!calcInput) return;
    const num = parseFloat(calcInput);
    const withGst = Number((num * 1.18).toFixed(2));
    setCalcHistory((prev) => [`${num} + 18% GST = ${withGst}`, ...prev]);
    setCalcInput(String(withGst));
  };

  const handleAddDiscount = () => {
    if (!calcInput) return;
    const num = parseFloat(calcInput);
    const withDisc = Number((num * 0.9).toFixed(2));
    setCalcHistory((prev) => [`${num} - 10% Disc = ${withDisc}`, ...prev]);
    setCalcInput(String(withDisc));
  };

  const handleAddCompareItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!compDesc.trim() || !compValA || !compValB) return;
    const newItem: CompareItem = {
      id: Math.random().toString(),
      description: compDesc.trim(),
      valA: parseFloat(compValA) || 0,
      valB: parseFloat(compValB) || 0,
    };
    setCompareItems((prev) => [...prev, newItem]);
    setCompDesc('');
    setCompValA('');
    setCompValB('');
  };

  const handleClearCompare = () => {
    setCompareItems([]);
  };

  const totalA = compareItems.reduce((sum, item) => sum + item.valA, 0);
  const totalB = compareItems.reduce((sum, item) => sum + item.valB, 0);
  const cheaperSide = totalA === totalB ? 'Equal' : totalA < totalB ? 'Side A' : 'Side B';
  const diffCheaper = Math.abs(totalA - totalB);

  // Month navigation
  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentMonthDate((prev) => {
      const offset = direction === 'prev' ? -1 : 1;
      return new Date(prev.getFullYear(), prev.getMonth() + offset, 1);
    });
  };

  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const daysInMonth = getDaysInMonth(currentMonthDate);
  const firstDay = getFirstDayOfMonth(currentMonthDate);
  const daysArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const emptyCells = Array.from({ length: firstDay }, () => null);

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const navigateDay = (direction: 'prev' | 'next') => {
    setSelectedDate((prev) => {
      const offset = direction === 'prev' ? -1 : 1;
      return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + offset);
    });
  };

  const jumpToToday = () => {
    const today = new Date();
    setSelectedDate(today);
    setCurrentMonthDate(today);
  };

  // Contacts filtered list
  const filteredContacts = contactsList.filter(c =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.role && c.role.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (c.email && c.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (c.phone && c.phone.includes(searchQuery))
  );

  const handleAddContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim()) return;
    const newContact = {
      id: Math.random().toString(),
      name: newContactName.trim(),
      phone: newContactPhone.trim(),
      email: newContactEmail.trim(),
      role: 'Client',
    };
    setContactsList(prev => [newContact, ...prev]);
    setNewContactName('');
    setNewContactPhone('');
    setNewContactEmail('');
    setShowAddContactModal(false);
  };

  const drawerRef = useRef<HTMLDivElement>(null);

  // Prevent wheel scroll on utility drawer from scrolling the main webpage behind it
  useEffect(() => {
    const el = drawerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      // Find if we are scrolling within an internal scrollable container in the drawer
      let target = e.target as HTMLElement | null;
      let canScroll = false;
      while (target && target !== el) {
        const overflowY = window.getComputedStyle(target).overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll') && target.scrollHeight > target.clientHeight) {
          canScroll = true;
          break;
        }
        target = target.parentElement;
      }

      e.stopPropagation();
      if (!canScroll) {
        e.preventDefault();
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, [isOpen, activeTab]);

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="utility-drawer-container"
            ref={drawerRef}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className={`fixed right-0 bottom-0 z-[10000] flex flex-row overflow-hidden pointer-events-auto bg-white dark:bg-[#0a0f1d] border-l border-slate-200/80 dark:border-white/10 shadow-2xl overscroll-contain ${
              !isMainHeaderVisible
                ? 'top-0'
                : 'top-16'
            }`}
          >
          {/* Slide-out Left Content Panel: strictly for non-keyboard tools */}
          <AnimatePresence>
            {activeTab && activeTab !== 'keyboard' && (
              <motion.div
                key="utility-content-panel"
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: activeTab === 'beta' ? 340 : 320 }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="h-full max-w-[calc(100vw-56px)] bg-white dark:bg-[#0b0e14] border-l border-slate-200 dark:border-slate-850 flex flex-col overflow-hidden select-none shrink-0 overscroll-contain"
              >
                <div key={activeTab} className="h-full w-full flex flex-col overflow-hidden animate-fade-in">
                {/* 1. CALENDAR TAB POPUP */}
                {activeTab === 'calendar' && (
                  <div className="h-full flex flex-col overflow-y-auto custom-scrollbar text-slate-800 dark:text-slate-200 font-sans bg-[#fbfcfd] dark:bg-[#0b0e14]">
                    {/* Header */}
                    <div className="h-10 px-4 border-b border-[#dbe3eb] dark:border-white/10 flex items-center justify-between shrink-0 bg-white dark:bg-[#0e121a]">
                      <h3 className="text-xs font-semibold tracking-widest text-[#0a192f] dark:text-white uppercase">
                        CALENDAR
                      </h3>
                      <button
                        onClick={() => setActiveTab(null)}
                        className="w-7 h-7 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                        title="Close"
                      >
                        <X size={14} />
                      </button>
                    </div>

                    <div className="p-4 space-y-4">
                      {/* Month Navigation Pill Card */}
                      <div className="bg-white dark:bg-[#121722] rounded-2xl border border-slate-200/70 dark:border-slate-800 p-2.5 flex items-center justify-between shadow-2xs">
                        <button
                          type="button"
                          onClick={() => navigateMonth('prev')}
                          className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ChevronLeft size={16} />
                        </button>

                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">
                          {months[currentMonthDate.getMonth()]} {currentMonthDate.getFullYear()}
                        </h4>

                        <button
                          type="button"
                          onClick={() => navigateMonth('next')}
                          className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>

                      {/* Clean Month Grid Card */}
                      <div className="bg-white dark:bg-[#121722] rounded-3xl border border-slate-200/70 dark:border-slate-800 p-4 shadow-2xs space-y-3">
                        {/* Day of Week Headers */}
                        <div className="grid grid-cols-7 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                            <div key={d} className="py-1">{d}</div>
                          ))}
                        </div>

                        {/* Calendar Day Numbers Grid */}
                        <div className="grid grid-cols-7 gap-y-2 text-center text-xs">
                          {emptyCells.map((_, i) => (
                            <div key={`empty-${i}`} className="h-8" />
                          ))}
                          {daysArray.map((day) => {
                            const isSelected = selectedDate.getDate() === day &&
                              selectedDate.getMonth() === currentMonthDate.getMonth() &&
                              selectedDate.getFullYear() === currentMonthDate.getFullYear();
                            const isToday = new Date().getDate() === day &&
                              new Date().getMonth() === currentMonthDate.getMonth() &&
                              new Date().getFullYear() === currentMonthDate.getFullYear();
                            const dayKey = `${currentMonthDate.getFullYear()}-${String(currentMonthDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                            const hasDayTasks = gTasks.some((t) => {
                              if (!t.dueAt || t.completed) return false;
                              const d = new Date(t.dueAt);
                              if (Number.isNaN(d.getTime())) return false;
                              const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                              return k === dayKey;
                            });

                            return (
                              <div key={day} className="flex flex-col items-center justify-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newD = new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth(), day);
                                    setSelectedDate(newD);
                                  }}
                                  className={`w-8 h-8 rounded-full flex items-center justify-center font-medium text-xs transition-all cursor-pointer ${isSelected
                                      ? 'bg-[#ff6325] text-white shadow-md shadow-orange-500/30'
                                      : isToday
                                        ? 'border border-[#ff6325] text-[#ff6325] font-semibold'
                                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                    }`}
                                >
                                  {day}
                                </button>
                                {hasDayTasks && (
                                  <span
                                    title="Has tasks due"
                                    className="w-1.5 h-1.5 rotate-45 bg-[#0A3161] dark:bg-blue-400 -mt-0.5"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Schedule for Selected Date Section */}
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                            SCHEDULE FOR {selectedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}
                          </h4>
                          <button
                            type="button"
                            onClick={() => {
                              const title = prompt('Enter quick booking note or schedule reminder:');
                              if (title && title.trim()) {
                                setNotesList((prev) => [
                                  {
                                    id: Math.random().toString(),
                                    title: title.trim(),
                                    content: `Scheduled for ${selectedDate.toLocaleDateString()}`,
                                    date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                                  },
                                  ...prev
                                ]);
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-[#ff6325] hover:bg-orange-100 dark:hover:bg-orange-900/50 text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Plus size={12} />
                            <span>Add</span>
                          </button>
                        </div>

                        {/* Events list / Bookings list */}
                        {dailyBookings.length > 0 ? (
                          <div className="space-y-2">
                            {dailyBookings.map((b) => (
                              <div
                                key={b.id}
                                className="p-3 rounded-2xl bg-white dark:bg-[#121722] border border-orange-200/70 dark:border-orange-900/30 shadow-2xs flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <h5 className="text-xs font-medium text-slate-900 dark:text-white truncate">
                                    {b.customerName || b.merchantName}
                                  </h5>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {b.serviceName}
                                  </p>
                                </div>
                                <span className="px-2 py-0.5 rounded-md bg-orange-100 dark:bg-orange-950 text-[#ff6325] text-[10px] font-medium font-mono shrink-0">
                                  {b.time}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="p-6 rounded-2xl border border-dashed border-slate-200/80 dark:border-slate-800 text-center flex items-center justify-center">
                            <p className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                              No customer appointments on this day.
                            </p>
                          </div>
                        )}

                        {/* Tasks due on selected date */}
                        {(() => {
                          const selKey = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
                          const dayTasks = gTasks.filter((t) => {
                            if (!t.dueAt) return false;
                            const d = new Date(t.dueAt);
                            if (Number.isNaN(d.getTime())) return false;
                            const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                            return k === selKey;
                          });
                          if (dayTasks.length === 0) return null;
                          return (
                            <div className="pt-3 space-y-1.5 border-t border-slate-200/70 dark:border-white/10">
                              <div className="flex items-center justify-between px-1">
                                <span className="text-[11px] font-semibold text-[#0A3161] dark:text-blue-300 uppercase tracking-wider">
                                  Tasks ({dayTasks.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('gtasks')}
                                  className="text-[11px] font-semibold text-[#FF5201] hover:underline"
                                >
                                  Open Tasks →
                                </button>
                              </div>
                              {dayTasks.map((t) => (
                                <div
                                  key={t.id}
                                  className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/60 dark:border-white/5"
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const patch = {
                                        completed: !t.completed,
                                        completedAt: !t.completed ? new Date().toISOString() : null,
                                      };
                                      if (useRemoteTasks) {
                                        updateTaskMutation.mutate({ id: t.id, patch });
                                      } else {
                                        tasksStore.updateTask(ownerKey, t.id, patch);
                                      }
                                    }}
                                    aria-label={`Toggle task ${t.title}`}
                                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                      t.completed
                                        ? 'bg-[#FF5201] border-[#FF5201] text-white'
                                        : 'border-[#FF5201]/70 hover:border-[#FF5201]'
                                    }`}
                                  >
                                    {t.completed && <Check size={10} strokeWidth={3} />}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('gtasks')}
                                    className={`flex-1 text-left text-xs truncate ${
                                      t.completed ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200 font-medium'
                                    }`}
                                  >
                                    {t.title}
                                  </button>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. CALCULATOR / KEEP TAB POPUP (BETA CALC from bit-tool.com) */}
                {activeTab === 'calc' && (
                  <div className="h-full flex flex-col overflow-hidden bg-white dark:bg-[#0c121e] text-slate-800 dark:text-slate-100 font-sans select-none">
                    {/* Header: # BETA CALC with circular action pills */}
                    <div className="h-10 px-4 bg-white dark:bg-[#0c121e] border-b border-[#dbe3eb] dark:border-white/10 flex items-center justify-between shrink-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[#00875a] dark:text-[#00a86b] font-semibold text-lg leading-none">#</span>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white uppercase tracking-wider font-sans">
                          BETA CALC
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCalcHistory([])}
                          className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                          title="History"
                        >
                          <History size={14} className="stroke-[1.75]" />
                        </button>
                        <button
                          type="button"
                          className="w-8 h-8 rounded-full bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                          title="Share"
                        >
                          <Share2 size={14} className="stroke-[1.75]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCalcInput('');
                            setCalcResult(null);
                            setCalcOperator('');
                          }}
                          className="w-8 h-8 rounded-full bg-red-50 hover:bg-red-100 dark:bg-red-950/30 flex items-center justify-center text-red-500 transition-colors cursor-pointer"
                          title="Clear Output"
                        >
                          <Trash2 size={14} className="stroke-[1.75]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab(null)}
                          className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors cursor-pointer"
                          title="Close"
                        >
                          <X size={16} className="stroke-[1.75]" />
                        </button>
                      </div>
                    </div>

                    {/* Middle Scrollable Section: Tape / Recording area */}
                    <div className="flex-1 flex flex-col justify-center items-center px-4 py-3 bg-[#f8fafc]/50 dark:bg-slate-950/20 border-t border-b border-slate-100 dark:border-white/5 overflow-y-auto">
                      {calcHistory.length > 0 ? (
                        <div className="w-full h-full max-h-32 overflow-y-auto space-y-1.5 custom-scrollbar text-right font-mono text-xs pr-1">
                          {calcHistory.map((h, i) => (
                            <div key={i} className="text-slate-400 dark:text-slate-500 hover:text-slate-700 transition-colors">
                              {h}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center text-center py-6 select-none">
                          <RotateCcw size={22} className="text-slate-300 dark:text-slate-600 mb-2 stroke-[1.75]" />
                          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                            Start typing to record Tape
                          </p>
                        </div>
                      )}
                    </div>

                    {/* SET BASE & Main Screen Display */}
                    <div className="px-5 py-3 bg-[#f1f5f9]/50 dark:bg-slate-900/30 flex items-center justify-between border-b border-slate-100 dark:border-white/5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        SET BASE
                      </span>
                      <span className="text-2xl font-semibold text-slate-900 dark:text-white font-mono tracking-tight">
                        {calcInput || (calcResult !== null ? calcResult : '0')}
                      </span>
                    </div>

                    {/* Quick Formula Pills: % GST, Discount, INR, Compare */}
                    <div className="px-4 py-2.5 grid grid-cols-4 gap-2 bg-white dark:bg-[#0c121e]">
                      <button
                        type="button"
                        onClick={handleAddGst}
                        className="py-1.5 px-2 rounded-xl border border-[#00875a]/30 hover:border-[#00875a] bg-white dark:bg-slate-900 text-[#00875a] dark:text-[#00a86b] text-[10.5px] font-medium transition-all flex items-center justify-center gap-1 shadow-2xs hover:scale-[1.02] cursor-pointer"
                      >
                        <span className="text-[10px] font-semibold">%</span> GST
                      </button>
                      <button
                        type="button"
                        onClick={handleAddDiscount}
                        className="py-1.5 px-2 rounded-xl border border-amber-400/40 hover:border-amber-500 bg-white dark:bg-slate-900 text-amber-500 dark:text-amber-400 text-[10.5px] font-medium transition-all flex items-center justify-center gap-1 shadow-2xs hover:scale-[1.02] cursor-pointer"
                      >
                        <Tag size={11} className="stroke-[1.75]" /> Discount
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrencySymbol((prev) => (prev === '₹' ? '$' : '₹'))}
                        className="py-1.5 px-2 rounded-xl border border-slate-200 dark:border-white/10 hover:border-slate-300 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-[10.5px] font-medium transition-all flex items-center justify-center gap-1 shadow-2xs hover:scale-[1.02] cursor-pointer"
                      >
                        <Globe size={11} className="stroke-[1.75]" /> INR
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompareMode(!compareMode)}
                        className={`py-1.5 px-2 rounded-xl border text-[10.5px] font-medium transition-all flex items-center justify-center gap-1 shadow-2xs hover:scale-[1.02] cursor-pointer ${compareMode
                            ? 'bg-[#00875a] text-white border-[#00875a]'
                            : 'border-slate-200 dark:border-white/10 hover:border-slate-300 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                          }`}
                      >
                        <ArrowUpDown size={11} className="stroke-[1.75]" /> Compare
                      </button>
                    </div>

                    {/* Compare Ledger if active */}
                    {compareMode && (
                      <div className="px-4 py-2 border-t border-slate-100 dark:border-white/5 max-h-40 overflow-y-auto">
                        <div className="flex justify-between items-center pb-1">
                          <span className="font-semibold uppercase text-[9px] tracking-wider text-slate-500">Price Compare Ledger</span>
                          <button
                            type="button"
                            onClick={handleClearCompare}
                            className="text-red-500 hover:text-red-400 font-medium text-[10px] cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                        <div className="space-y-1 font-mono text-[11px]">
                          {compareItems.map((item) => (
                            <div key={item.id} className="flex justify-between border-b border-slate-100 dark:border-slate-800/40 py-0.5">
                              <span>{item.description}</span>
                              <span>{currencySymbol}{item.valA} vs {currencySymbol}{item.valB}</span>
                            </div>
                          ))}
                        </div>
                        <form onSubmit={handleAddCompareItem} className="grid grid-cols-3 gap-1 pt-1.5">
                          <input
                            type="text"
                            required
                            value={compDesc}
                            onChange={(e) => setCompDesc(e.target.value)}
                            placeholder="Item"
                            className="col-span-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-0.5 text-[10px]"
                          />
                          <input
                            type="number"
                            required
                            step="any"
                            value={compValA}
                            onChange={(e) => setCompValA(e.target.value)}
                            placeholder="Side A"
                            className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-0.5 text-[10px] font-mono"
                          />
                          <input
                            type="number"
                            required
                            step="any"
                            value={compValB}
                            onChange={(e) => setCompValB(e.target.value)}
                            placeholder="Side B"
                            className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-0.5 text-[10px] font-mono"
                          />
                          <button
                            type="submit"
                            className="bg-[#00875a] text-white rounded flex items-center justify-center font-medium"
                          >
                            <Plus size={12} />
                          </button>
                        </form>
                      </div>
                    )}

                    {/* Numeric Keypad Matrix (clean medium font weight matching screenshot) */}
                    <div className="p-4 pt-1 grid grid-cols-4 gap-2.5 bg-white dark:bg-[#0c121e]">
                      {/* Row 1: ↺, ⌫, /, x */}
                      <button
                        type="button"
                        onClick={() => handleCalcBtn('C')}
                        className="h-12 rounded-[16px] bg-[#fff1f2] dark:bg-rose-950/20 text-[#f43f5e] hover:bg-[#ffe4e6] flex items-center justify-center transition-all active:scale-95 shadow-2xs cursor-pointer"
                        title="Clear / Reset"
                      >
                        <RotateCcw size={16} className="stroke-[1.75]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCalcBtn('⌫')}
                        className="h-12 rounded-[16px] bg-[#f0f4f8] dark:bg-slate-800/60 text-[#334155] dark:text-slate-300 hover:bg-[#e2e8f0] flex items-center justify-center transition-all active:scale-95 shadow-2xs cursor-pointer"
                        title="Backspace"
                      >
                        <Delete size={17} className="stroke-[1.8]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCalcBtn('/')}
                        className="h-12 rounded-[16px] bg-[#e6fbf2] dark:bg-emerald-950/30 text-[#00875a] dark:text-[#00a86b] hover:bg-[#cbf7e3] text-lg font-medium transition-all active:scale-95 shadow-2xs cursor-pointer"
                      >
                        /
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCalcBtn('*')}
                        className="h-12 rounded-[16px] bg-[#e6fbf2] dark:bg-emerald-950/30 text-[#00875a] dark:text-[#00a86b] hover:bg-[#cbf7e3] text-base font-medium transition-all active:scale-95 shadow-2xs cursor-pointer"
                      >
                        x
                      </button>

                      {/* Row 2: 7, 8, 9, - */}
                      {['7', '8', '9'].map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleCalcBtn(k)}
                          className="h-12 rounded-[16px] bg-[#f8fafc] dark:bg-slate-900 hover:bg-[#f1f5f9] text-[#1e293b] dark:text-slate-100 text-lg font-medium font-sans transition-all active:scale-95 shadow-2xs cursor-pointer"
                        >
                          {k}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleCalcBtn('-')}
                        className="h-12 rounded-[16px] bg-[#e6fbf2] dark:bg-emerald-950/30 text-[#00875a] dark:text-[#00a86b] hover:bg-[#cbf7e3] text-xl font-medium transition-all active:scale-95 shadow-2xs cursor-pointer"
                      >
                        -
                      </button>

                      {/* Row 3: 4, 5, 6, + */}
                      {['4', '5', '6'].map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleCalcBtn(k)}
                          className="h-12 rounded-[16px] bg-[#f8fafc] dark:bg-slate-900 hover:bg-[#f1f5f9] text-[#1e293b] dark:text-slate-100 text-lg font-medium font-sans transition-all active:scale-95 shadow-2xs cursor-pointer"
                        >
                          {k}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleCalcBtn('+')}
                        className="h-12 rounded-[16px] bg-[#e6fbf2] dark:bg-emerald-950/30 text-[#00875a] dark:text-[#00a86b] hover:bg-[#cbf7e3] text-xl font-medium transition-all active:scale-95 shadow-2xs cursor-pointer"
                      >
                        +
                      </button>

                      {/* Row 4 & 5: 1, 2, 3 and '=' spanning 2 rows */}
                      <div className="col-span-3 grid grid-cols-3 gap-2.5">
                        {['1', '2', '3'].map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => handleCalcBtn(k)}
                            className="h-12 rounded-[16px] bg-[#f8fafc] dark:bg-slate-900 hover:bg-[#f1f5f9] text-[#1e293b] dark:text-slate-100 text-lg font-medium font-sans transition-all active:scale-95 shadow-2xs cursor-pointer"
                          >
                            {k}
                          </button>
                        ))}

                        <button
                          type="button"
                          className="h-12 rounded-[16px] bg-[#f0f4f8] dark:bg-slate-800/60 text-[#334155] dark:text-slate-300 hover:bg-[#e2e8f0] text-xs font-medium uppercase tracking-wider transition-all active:scale-95 shadow-2xs cursor-pointer flex items-center justify-center"
                        >
                          SCI
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCalcBtn('0')}
                          className="h-12 rounded-[16px] bg-[#f8fafc] dark:bg-slate-900 hover:bg-[#f1f5f9] text-[#1e293b] dark:text-slate-100 text-lg font-medium font-sans transition-all active:scale-95 shadow-2xs cursor-pointer"
                        >
                          0
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCalcBtn('.')}
                          className="h-12 rounded-[16px] bg-[#f8fafc] dark:bg-slate-900 hover:bg-[#f1f5f9] text-[#1e293b] dark:text-slate-100 text-lg font-medium font-sans transition-all active:scale-95 shadow-2xs cursor-pointer"
                        >
                          .
                        </button>
                      </div>

                      {/* Equal Button: Tall Solid Green Button matching screenshot */}
                      <button
                        type="button"
                        onClick={() => handleCalcBtn('=')}
                        className="col-span-1 h-[106px] rounded-[18px] bg-[#00875a] hover:bg-[#00704a] text-white text-2xl font-medium transition-all active:scale-95 flex items-center justify-center shadow-[0_4px_14px_rgba(0,135,90,0.35)] cursor-pointer"
                      >
                        =
                      </button>
                    </div>

                    {/* Dark Solid Navy Tape Running Total Footer matching screenshot */}
                    <div className="mt-auto bg-[#0a1120] text-white px-5 py-3.5 flex flex-col justify-center border-t border-slate-800">
                      <span className="text-[9px] font-semibold tracking-widest uppercase text-slate-400">
                        TAPE RUNNING TOTAL
                      </span>
                      <span className="text-xl font-semibold font-mono text-[#00c781] tracking-tight leading-tight mt-0.5">
                        {currencySymbol}{(calcResult !== null ? calcResult : parseFloat(calcInput || '0')).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}

                {/* 3. NOTES TAB POPUP (NOTES from bit-tool.com) */}
                {activeTab === 'tasks' && (
                  <div className="h-full flex flex-col overflow-hidden bg-white dark:bg-[#0c121e] text-slate-800 dark:text-slate-100 font-sans select-none relative">
                    {/* Top App Header: NOTES & Close X */}
                    <div className="h-10 px-4 bg-white dark:bg-[#0c121e] border-b border-[#dbe3eb] dark:border-white/10 flex items-center justify-between shrink-0">
                      <span className="text-xs font-semibold tracking-wider text-[#0a1120] dark:text-white uppercase font-sans">
                        NOTES
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab(null)}
                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        title="Close"
                      >
                        <X size={15} className="stroke-[1.75]" />
                      </button>
                    </div>

                    {/* Subheader: My Notes title + blue '+ New Note' button */}
                    <div className="px-5 pt-5 pb-3 flex items-center justify-between shrink-0">
                      <h3 className="text-lg font-semibold text-[#0a3161] dark:text-white font-sans tracking-tight">
                        My Notes
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowAddNoteModal(true)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium transition-all shadow-[0_2px_8px_rgba(37,99,235,0.3)] flex items-center gap-1.5 cursor-pointer hover:scale-[1.02] active:scale-95"
                      >
                        <Plus size={15} className="stroke-[1.75]" /> New Note
                      </button>
                    </div>

                    {/* Content Section: Dashed empty state box or notes list */}
                    <div className="flex-1 overflow-y-auto px-5 pb-5 custom-scrollbar">
                      {notesList.length === 0 ? (
                        <div className="mt-3 p-8 rounded-[22px] border border-dashed border-[#cbd5e1] dark:border-slate-800 flex items-center justify-center text-center">
                          <p className="text-sm font-medium text-slate-500 dark:text-slate-400 max-w-[200px] leading-relaxed">
                            No notes yet. Click the button above to create one.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3 pt-2">
                          {notesList.map((n) => (
                            <div
                              key={n.id}
                              className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/5 space-y-1 shadow-2xs group hover:border-[#ff6325] transition-all"
                            >
                              <div className="flex justify-between items-start">
                                <h4 className="font-medium text-xs text-[#0a3161] dark:text-white">
                                  {n.title}
                                </h4>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {n.date}
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                                {n.content}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* New Note Modal Popup */}
                    {showAddNoteModal && (
                      <div className="absolute inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                        <div className="w-full bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-white/10 p-4 shadow-2xl space-y-3">
                          <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-white/5">
                            <h4 className="font-medium text-xs text-[#0a3161] dark:text-white uppercase tracking-wider">
                              Create New Note
                            </h4>
                            <button
                              type="button"
                              onClick={() => setShowAddNoteModal(false)}
                              className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
                            >
                              <X size={15} />
                            </button>
                          </div>
                          <form onSubmit={handleAddNoteSubmit} className="space-y-2.5">
                            <div>
                              <label className="text-[10px] font-medium text-slate-500 uppercase tracking-wider block mb-1">
                                Note Title *
                              </label>
                              <input
                                type="text"
                                required
                                value={newNoteTitle}
                                onChange={(e) => setNewNoteTitle(e.target.value)}
                                placeholder="e.g. Booking guidelines"
                                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs outline-none text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-medium text-slate-500 uppercase tracking-wider block mb-1">
                                Note Content
                              </label>
                              <textarea
                                rows={3}
                                value={newNoteContent}
                                onChange={(e) => setNewNoteContent(e.target.value)}
                                placeholder="Write details here..."
                                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs outline-none text-slate-900 dark:text-white"
                              />
                            </div>
                            <div className="flex gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setShowAddNoteModal(false)}
                                className="flex-1 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="flex-1 py-1.5 rounded-xl bg-[#ff6325] hover:bg-[#e0531c] text-white text-xs font-medium shadow-xs"
                              >
                                Save Note
                              </button>
                            </div>
                          </form>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 4. CONTACTS TAB POPUP (GLOBAL CONTACTS from bit-tool.com) */}
                {activeTab === 'contacts' && (
                  <div className="h-full flex flex-col overflow-hidden bg-white dark:bg-[#0c121e] text-slate-800 dark:text-slate-100 font-sans select-none relative">
                    {/* Top App Header: GLOBAL CONTACTS & Close X */}
                    <div className="h-10 px-4 bg-white dark:bg-[#0c121e] border-b border-[#dbe3eb] dark:border-white/10 flex items-center justify-between shrink-0">
                      <span className="text-xs font-semibold tracking-wider text-[#0a1120] dark:text-white uppercase font-sans">
                        GLOBAL CONTACTS
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveTab(null)}
                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/10 flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        title="Close"
                      >
                        <X size={15} className="stroke-[1.75]" />
                      </button>
                    </div>

                    {/* Subheader: Global Contacts title + blue '+ Add Contact' button */}
                    <div className="px-5 pt-5 pb-3 flex items-center justify-between shrink-0">
                      <h3 className="text-lg font-semibold text-slate-900 dark:text-white font-sans tracking-tight">
                        Global Contacts
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowAddContactModal(true)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium transition-all shadow-[0_2px_8px_rgba(37,99,235,0.3)] flex items-center gap-1.5 cursor-pointer hover:scale-[1.02] active:scale-95"
                      >
                        <Plus size={15} className="stroke-[1.75]" /> Add Contact
                      </button>
                    </div>

                    {/* Search Bar matching screenshot */}
                    <div className="px-5 pb-4 shrink-0">
                      <div className="relative">
                        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 stroke-[1.75]" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search global contacts..."
                          className="w-full bg-white dark:bg-slate-900/50 border border-slate-200/90 dark:border-white/10 rounded-2xl pl-10 pr-3.5 py-2.5 text-xs outline-none text-slate-800 dark:text-white placeholder:text-slate-400 focus:border-[#2563eb] transition-all shadow-2xs"
                        />
                      </div>
                    </div>

                    {/* Contacts List or Empty State matching screenshot */}
                    <div className="flex-1 overflow-y-auto px-5 pb-5 custom-scrollbar">
                      {filteredContacts.length === 0 ? (
                        <div className="h-full min-h-[220px] flex items-center justify-center text-center">
                          <p className="text-sm font-medium text-slate-400 dark:text-slate-500">
                            No contacts found.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {filteredContacts.map((c) => (
                            <div
                              key={c.id}
                              className="p-3 rounded-2xl border border-slate-200/80 dark:border-white/10 hover:border-blue-400 dark:hover:border-blue-500 bg-slate-50/50 dark:bg-white/5 transition-all shadow-2xs group"
                            >
                              <div className="flex justify-between items-start">
                                <h4 className="font-medium text-xs text-slate-900 dark:text-white truncate">
                                  {c.name}
                                </h4>
                                <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#2563eb] dark:text-blue-400">
                                  {c.role || 'Contact'}
                                </span>
                              </div>
                              {c.phone && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono">
                                  {c.phone}
                                </p>
                              )}
                              {c.email && (
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
                                  {c.email}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Add Contact Modal Popup */}
                    {showAddContactModal && (
                      <div className="absolute inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                        <div className="w-full bg-white dark:bg-[#0f172a] rounded-2xl border border-slate-200 dark:border-white/10 p-4 shadow-2xl space-y-3">
                          <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-white/5">
                            <h4 className="font-medium text-xs text-slate-900 dark:text-white uppercase tracking-wider">
                              New Global Contact
                            </h4>
                            <button
                              type="button"
                              onClick={() => setShowAddContactModal(false)}
                              className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
                            >
                              <X size={15} />
                            </button>
                          </div>
                          <form onSubmit={handleAddContactSubmit} className="space-y-2.5">
                            <div>
                              <label className="text-[10px] font-medium text-slate-500 uppercase tracking-wider block mb-1">
                                Full Name *
                              </label>
                              <input
                                type="text"
                                required
                                value={newContactName}
                                onChange={(e) => setNewContactName(e.target.value)}
                                placeholder="e.g. Ramesh Kumar"
                                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs outline-none text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-medium text-slate-500 uppercase tracking-wider block mb-1">
                                Phone Number
                              </label>
                              <input
                                type="tel"
                                value={newContactPhone}
                                onChange={(e) => setNewContactPhone(e.target.value)}
                                placeholder="+91 98765 43210"
                                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs outline-none font-mono text-slate-900 dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-medium text-slate-500 uppercase tracking-wider block mb-1">
                                Email Address
                              </label>
                              <input
                                type="email"
                                value={newContactEmail}
                                onChange={(e) => setNewContactEmail(e.target.value)}
                                placeholder="name@domain.com"
                                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-1.5 text-xs outline-none font-mono text-slate-900 dark:text-white"
                              />
                            </div>
                            <div className="flex gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setShowAddContactModal(false)}
                                className="flex-1 py-1.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="flex-1 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-medium hover:bg-[#1d4ed8] shadow-xs"
                              >
                                Save Contact
                              </button>
                            </div>
                          </form>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Google Tasks-style Tasks Panel */}
                {activeTab === 'gtasks' && (
                  <TasksPanel
                    tasks={gTasks}
                    lists={taskLists}
                    activeListId={activeTaskListId}
                    onSelectList={(listId) => tasksStore.setActiveListId(ownerKey, listId)}
                    onClose={() => setActiveTab(null)}
                    onAddTask={(task) =>
                      useRemoteTasks
                        ? createTaskMutation.mutate(task)
                        : tasksStore.addTask(ownerKey, task)
                    }
                    onUpdateTask={(id, patch) =>
                      useRemoteTasks
                        ? updateTaskMutation.mutate({ id, patch })
                        : tasksStore.updateTask(ownerKey, id, patch)
                    }
                    onDeleteTask={(id) =>
                      useRemoteTasks
                        ? deleteTaskMutation.mutate(id)
                        : tasksStore.deleteTask(ownerKey, id)
                    }
                    onReorderTasks={(orderedIds) => {
                      if (!useRemoteTasks) {
                        tasksStore.reorderTasks(ownerKey, orderedIds);
                      }
                    }}
                    onClearCompleted={(listId) =>
                      useRemoteTasks
                        ? clearCompletedMutation.mutate()
                        : tasksStore.clearCompleted(ownerKey, listId)
                    }
                  />
                )}

                {/* 6. Virtual Keyboard Panel (Rendered independently outside the drawer panel) */}

                {/* 7. BETA APP LAUNCHER PANEL (Exact match to Beta Ecosystem screenshot) */}
                {activeTab === 'beta' && (
                  <div className="flex-1 flex flex-col h-full bg-white dark:bg-[#0c121e] text-left font-sans select-none overflow-hidden">
                    {/* Header: BETA Logo + Edit Button + Close */}
                    <div className="flex items-center justify-between h-10 px-4 border-b border-[#dbe3eb] dark:border-white/10 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <h2 id="launcher-title" className="launcher-brand-title text-[28px] leading-none text-[#004aad] dark:text-[#38bdf8] tracking-wider select-none" style={{ fontFamily: '"Saira Stencil One", Anton, sans-serif' }}>
                          BETA
                        </h2>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIsEditingBeta(!isEditingBeta)}
                          className={`flex items-center gap-1 px-3 py-1 rounded-lg border text-[11px] font-medium shadow-2xs transition-all cursor-pointer ${isEditingBeta
                              ? 'border-emerald-500 bg-emerald-50/80 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-600'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                            }`}
                        >
                          {isEditingBeta ? (
                            <>
                              <Check size={12} className="stroke-[1.8] text-emerald-600 dark:text-emerald-400" />
                              <span className="font-semibold text-[#00875a] dark:text-[#00c781]">Done</span>
                            </>
                          ) : (
                            <>
                              <Edit3 size={11} />
                              <span>Edit</span>
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => {
                            setIsEditingBeta(false);
                            setActiveTab(null);
                          }}
                          className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors cursor-pointer"
                        >
                          <X size={15} />
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto px-3.5 py-2.5 space-y-3 custom-scrollbar flex flex-col justify-between">
                      <div className="space-y-3">
                        {/* Favorites / Recent Card Container */}
                        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3 bg-white dark:bg-slate-900/40 shadow-xs space-y-2.5">
                          {/* Tabs: FAVORITES | RECENT with underline indicator */}
                          <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800/60 pb-1.5">
                            <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider">
                              <button
                                type="button"
                                onClick={() => setBetaSubTab('favorites')}
                                className={`transition-all cursor-pointer pb-1 ${betaSubTab === 'favorites'
                                    ? 'text-[#00875a] border-b-2 border-[#00875a] font-semibold'
                                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 border-b-2 border-transparent'
                                  }`}
                              >
                                FAVORITES
                              </button>
                              <span className="text-slate-300 dark:text-slate-700 font-normal pb-1">|</span>
                              <button
                                type="button"
                                onClick={() => setBetaSubTab('recent')}
                                className={`transition-all cursor-pointer pb-1 ${betaSubTab === 'recent'
                                    ? 'text-[#00875a] border-b-2 border-[#00875a] font-semibold'
                                    : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 border-b-2 border-transparent'
                                  }`}
                              >
                                RECENT
                              </button>
                            </div>
                          </div>

                          {/* Top Content: FAVORITES vs RECENT */}
                          {betaSubTab === 'favorites' ? (
                            <div className="grid grid-cols-3 gap-y-3 gap-x-2 pt-0.5 text-center">
                              {/* Cliks */}
                              {favoriteAppIds.includes('cliks') && (
                                <div className={`relative flex flex-col items-center gap-1 group ${isEditingBeta ? 'animate-jiggle' : ''}`}>
                                  {isEditingBeta && (
                                    <button
                                      type="button"
                                      onClick={() => toggleFavorite('cliks')}
                                      className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#ef4444] text-white flex items-center justify-center shadow-md z-20 hover:scale-110 cursor-pointer animate-in zoom-in-75 duration-150"
                                      title="Remove from favorites"
                                    >
                                      <X size={12} className="stroke-[1.8]" />
                                    </button>
                                  )}
                                  <a
                                    href={isEditingBeta ? undefined : "https://cliks.beta-softnet.com/"}
                                    target={isEditingBeta ? undefined : "_blank"}
                                    rel="noopener noreferrer"
                                    onClick={() => !isEditingBeta && handleAppLaunch({ id: 'cliks', name: 'Cliks', url: 'https://cliks.beta-softnet.com/', icon: 'cliks', bg: 'bg-[#00875a]/10', color: 'text-[#00875a]' })}
                                    className="flex flex-col items-center gap-1 cursor-pointer w-full"
                                  >
                                    <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 flex items-center justify-center transition-all group-hover:scale-105 shadow-2xs overflow-hidden p-1.5">
                                      <img src="/tools/cliks.png" alt="Cliks" className="w-full h-full object-contain" />
                                    </div>
                                    <span className="launcher-mini-name text-[11px] font-bold text-slate-900 dark:text-slate-100 px-0.5">Cliks</span>
                                  </a>
                                </div>
                              )}

                              {/* BNXmail */}
                              {favoriteAppIds.includes('bnxmail') && (
                                <div className={`relative flex flex-col items-center gap-1 group ${isEditingBeta ? 'animate-jiggle-reverse' : ''}`}>
                                  {isEditingBeta && (
                                    <button
                                      type="button"
                                      onClick={() => toggleFavorite('bnxmail')}
                                      className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#ef4444] text-white flex items-center justify-center shadow-md z-20 hover:scale-110 cursor-pointer animate-in zoom-in-75 duration-150"
                                      title="Remove from favorites"
                                    >
                                      <X size={12} className="stroke-[1.8]" />
                                    </button>
                                  )}
                                  <a
                                    href={isEditingBeta ? undefined : "https://www.bnxmail.com/login"}
                                    target={isEditingBeta ? undefined : "_blank"}
                                    rel="noopener noreferrer"
                                    onClick={() => !isEditingBeta && handleAppLaunch({ id: 'bnxmail', name: 'BNXmail', url: 'https://www.bnxmail.com/login', icon: 'bnxmail', bg: 'bg-sky-500/10', color: 'text-[#0052cc]' })}
                                    className="flex flex-col items-center gap-1 cursor-pointer w-full"
                                  >
                                    <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 flex items-center justify-center transition-all group-hover:scale-105 shadow-2xs overflow-hidden p-1.5">
                                      <img src="/tools/bnxmail.png" alt="BNXmail" className="w-full h-full object-contain" />
                                    </div>
                                    <span className="launcher-mini-name text-[11px] font-bold text-slate-900 dark:text-slate-100 px-0.5">BNXmail</span>
                                  </a>
                                </div>
                              )}

                              {/* Bit-Tool */}
                              {favoriteAppIds.includes('bit-tool') && (
                                <div className={`relative flex flex-col items-center gap-1 group ${isEditingBeta ? 'animate-jiggle' : ''}`}>
                                  {isEditingBeta && (
                                    <button
                                      type="button"
                                      onClick={() => toggleFavorite('bit-tool')}
                                      className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#ef4444] text-white flex items-center justify-center shadow-md z-20 hover:scale-110 cursor-pointer animate-in zoom-in-75 duration-150"
                                      title="Remove from favorites"
                                    >
                                      <X size={12} className="stroke-[1.8]" />
                                    </button>
                                  )}
                                  <a
                                    href={isEditingBeta ? undefined : "https://bit-tool.com/"}
                                    target={isEditingBeta ? undefined : "_blank"}
                                    rel="noopener noreferrer"
                                    onClick={() => !isEditingBeta && handleAppLaunch({ id: 'bit-tool', name: 'Bit-Tool', url: 'https://bit-tool.com/', icon: 'sliders', bg: 'bg-blue-500/10', color: 'text-[#0052cc]' })}
                                    className="flex flex-col items-center gap-1 cursor-pointer w-full"
                                  >
                                    <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 flex items-center justify-center transition-all group-hover:scale-105 shadow-2xs overflow-hidden p-1.5">
                                      <img src="/tools/bit-tool.png" alt="Bit-Tool" className="w-full h-full object-contain" />
                                    </div>
                                    <span className="launcher-mini-name text-[11px] font-bold text-slate-900 dark:text-slate-100 px-0.5">Bit-Tool</span>
                                  </a>
                                </div>
                              )}

                              {/* B2Auth */}
                              {favoriteAppIds.includes('b2auth') && (
                                <div className={`relative flex flex-col items-center gap-1 group ${isEditingBeta ? 'animate-jiggle-reverse' : ''}`}>
                                  {isEditingBeta && (
                                    <button
                                      type="button"
                                      onClick={() => toggleFavorite('b2auth')}
                                      className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#ef4444] text-white flex items-center justify-center shadow-md z-20 hover:scale-110 cursor-pointer animate-in zoom-in-75 duration-150"
                                      title="Remove from favorites"
                                    >
                                      <X size={12} className="stroke-[1.8]" />
                                    </button>
                                  )}
                                  <a
                                    href={isEditingBeta ? undefined : "https://www.b2auth.com/"}
                                    target={isEditingBeta ? undefined : "_blank"}
                                    rel="noopener noreferrer"
                                    onClick={() => !isEditingBeta && handleAppLaunch({ id: 'b2auth', name: 'B2Auth', url: 'https://www.b2auth.com/', icon: 'b2auth', bg: 'bg-slate-100', color: 'text-slate-700' })}
                                    className="flex flex-col items-center gap-1 cursor-pointer w-full"
                                  >
                                    <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 flex items-center justify-center transition-all group-hover:scale-105 shadow-2xs overflow-hidden p-1.5">
                                      <img src="/tools/b2auth.png" alt="B2Auth" className="w-full h-full object-contain" />
                                    </div>
                                    <span className="launcher-mini-name text-[11px] font-bold text-slate-900 dark:text-slate-100 px-0.5">B2Auth</span>
                                  </a>
                                </div>
                              )}
                            </div>
                          ) : (
                            /* RECENT Apps view - Exactly matching the screenshot */
                            <div className="pt-0.5">
                              {recentApps.length === 0 ? (
                                <div className="py-4 text-center text-[11px] text-slate-400">
                                  No recent applications
                                </div>
                              ) : (
                                <div className="grid grid-cols-3 gap-y-3 gap-x-2 text-center">
                                  {recentApps.map((app) => (
                                    <a
                                      key={app.id}
                                      href={app.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => setActiveTab(null)}
                                      className="flex flex-col items-center gap-1 group cursor-pointer"
                                    >
                                      <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 flex items-center justify-center transition-all group-hover:scale-105 shadow-2xs overflow-hidden p-1.5">
                                        {app.id === 'bit-tool' ? (
                                          <img src="/tools/bit-tool.png" alt="Bit-Tool" className="w-full h-full object-contain" />
                                        ) : app.id === 'cliks' ? (
                                          <img src="/tools/cliks.png" alt="Cliks" className="w-full h-full object-contain" />
                                        ) : app.id === 'cliks-bus' ? (
                                          <img src="/tools/cliks-business.png" alt="CliksBusiness" className="w-full h-full object-contain" />
                                        ) : app.id === 'bnxmail' ? (
                                          <img src="/tools/bnxmail.png" alt="BNXmail" className="w-full h-full object-contain" />
                                        ) : (
                                          <img src="/tools/b2auth.png" alt="B2Auth" className="w-full h-full object-contain" />
                                        )}
                                      </div>
                                      <span className="launcher-mini-name text-[11px] font-bold text-slate-900 dark:text-slate-100 px-0.5">
                                        {app.name}
                                      </span>
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* BASE Section (Exact match to PUBLIC screenshot) */}
                        {/* BASE Section (Exact match to all 3 screenshots: BASE, PUBLIC, and BUSINESS) */}
                        <div className="space-y-3 pt-1">
                          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider">
                            <span
                              onClick={() => setBaseFilter('all')}
                              className="text-[#0a1120] dark:text-slate-100 font-semibold tracking-wide text-xs cursor-pointer select-none"
                              title="Show all BASE apps"
                            >
                              BASE
                            </span>
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => setBaseFilter(prev => prev === 'public' ? 'all' : 'public')}
                                className={`cursor-pointer transition-all pb-1 text-[11px] ${baseFilter === 'public'
                                    ? 'text-[#00875a] dark:text-[#00c781] border-b-2 border-[#00875a] font-semibold'
                                    : 'text-[#94a3b8] hover:text-slate-600 font-semibold border-b-2 border-transparent'
                                  }`}
                              >
                                PUBLIC
                              </button>
                              <span className="text-[#cbd5e1] dark:text-slate-700 font-normal pb-1">|</span>
                              <button
                                type="button"
                                onClick={() => setBaseFilter(prev => prev === 'business' ? 'all' : 'business')}
                                className={`cursor-pointer transition-all pb-1 text-[11px] ${baseFilter === 'business'
                                    ? 'text-[#00875a] dark:text-[#00c781] border-b-2 border-[#00875a] font-semibold'
                                    : 'text-[#94a3b8] hover:text-slate-600 font-semibold border-b-2 border-transparent'
                                  }`}
                              >
                                BUSINESS
                              </button>
                            </div>
                          </div>

                          {/* Base Apps Grid: When baseFilter is 'all', show Row 1 (4 apps) + Row 2 (CliksBusiness) exactly matching screenshot */}
                          {baseFilter === 'business' ? (
                            <div className="grid grid-cols-4 gap-2.5 text-center">
                              {/* Cliks Business */}
                              <div className="relative group">
                                <div className="base-app-tooltip absolute -top-8 left-1/2 z-30 px-2.5 py-1 bg-[#10172a] text-white text-[11px] font-bold rounded-lg shadow-lg whitespace-nowrap">
                                  CliksBusiness
                                </div>
                                <a
                                  href="https://www.cliksbusiness.com/"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => handleAppLaunch({ id: 'cliks-bus', name: 'CliksBusiness', url: 'https://www.cliksbusiness.com/', icon: 'cliks', bg: 'bg-[#00875a]/10', color: 'text-[#00875a]' })}
                                  className="p-2.5 rounded-[18px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col items-center justify-center gap-1.5 hover:shadow-xs transition-all group hover:scale-[1.03] cursor-pointer"
                                >
                                  <div className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center group-hover:scale-105 transition-transform overflow-hidden p-1">
                                    <img src="/tools/cliks-business.png" alt="CliksBusiness" className="w-full h-full object-contain" />
                                  </div>
                                  <span className="launcher-mini-name text-[10px] font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap tracking-tighter px-0.5">CliksBus...</span>
                                </a>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              {/* Row 1: Cliks, BNXmail, Bit-Tool, B2Auth */}
                              <div className="grid grid-cols-4 gap-2.5 text-center">
                                {/* Cliks */}
                                <div className={`relative group ${isEditingBeta ? 'animate-jiggle' : ''}`}>
                                  <div className="base-app-tooltip absolute -top-8 left-1/2 z-30 px-2.5 py-1 bg-[#10172a] text-white text-[11px] font-bold rounded-lg shadow-lg whitespace-nowrap">
                                    Cliks
                                  </div>
                                  {isEditingBeta && (
                                    <button
                                      type="button"
                                      onClick={() => toggleFavorite('cliks')}
                                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center z-20 hover:scale-110 cursor-pointer transition-transform"
                                      title={favoriteAppIds.includes('cliks') ? "Remove from Favorites" : "Add to Favorites"}
                                    >
                                      <span className="text-[#f59e0b] text-xs leading-none select-none">★</span>
                                    </button>
                                  )}
                                  <a
                                    href={isEditingBeta ? undefined : "https://cliks.beta-softnet.com/"}
                                    target={isEditingBeta ? undefined : "_blank"}
                                    rel="noopener noreferrer"
                                    onClick={() => !isEditingBeta && handleAppLaunch({ id: 'cliks', name: 'Cliks', url: 'https://cliks.beta-softnet.com/', icon: 'cliks', bg: 'bg-[#00875a]/10', color: 'text-[#00875a]' })}
                                    className="p-2.5 rounded-[18px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col items-center justify-center gap-1.5 hover:shadow-xs transition-all group hover:scale-[1.03] cursor-pointer w-full"
                                  >
                                    <div className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center group-hover:scale-105 transition-transform overflow-hidden p-1">
                                      <img src="/tools/cliks.png" alt="Cliks" className="w-full h-full object-contain" />
                                    </div>
                                    <span className="launcher-mini-name text-[10.5px] font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap tracking-tight">Cliks</span>
                                  </a>
                                </div>

                                {/* BNXmail */}
                                <div className={`relative group ${isEditingBeta ? 'animate-jiggle-reverse' : ''}`}>
                                  <div className="base-app-tooltip absolute -top-8 left-1/2 z-30 px-2.5 py-1 bg-[#10172a] text-white text-[11px] font-bold rounded-lg shadow-lg whitespace-nowrap">
                                    BNXmail
                                  </div>
                                  {isEditingBeta && (
                                    <button
                                      type="button"
                                      onClick={() => toggleFavorite('bnxmail')}
                                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center z-20 hover:scale-110 cursor-pointer transition-transform"
                                      title={favoriteAppIds.includes('bnxmail') ? "Remove from Favorites" : "Add to Favorites"}
                                    >
                                      <span className="text-[#f59e0b] text-xs leading-none select-none">★</span>
                                    </button>
                                  )}
                                  <a
                                    href={isEditingBeta ? undefined : "https://www.bnxmail.com/login"}
                                    target={isEditingBeta ? undefined : "_blank"}
                                    rel="noopener noreferrer"
                                    onClick={() => !isEditingBeta && handleAppLaunch({ id: 'bnxmail', name: 'BNXmail', url: 'https://www.bnxmail.com/login', icon: 'bnxmail', bg: 'bg-sky-500/10', color: 'text-[#0052cc]' })}
                                    className="p-2.5 rounded-[18px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col items-center justify-center gap-1.5 hover:shadow-xs transition-all group hover:scale-[1.03] cursor-pointer w-full"
                                  >
                                    <div className="w-9 h-9 rounded-full bg-sky-50 dark:bg-sky-950/40 flex items-center justify-center group-hover:scale-105 transition-transform overflow-hidden p-1">
                                      <img src="/tools/bnxmail.png" alt="BNXmail" className="w-full h-full object-contain" />
                                    </div>
                                    <span className="launcher-mini-name text-[10px] font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap tracking-tight">BNXmail</span>
                                  </a>
                                </div>

                                {/* Bit-Tool */}
                                <div className={`relative group ${isEditingBeta ? 'animate-jiggle' : ''}`}>
                                  <div className="base-app-tooltip absolute -top-8 left-1/2 z-30 px-2.5 py-1 bg-[#10172a] text-white text-[11px] font-bold rounded-lg shadow-lg whitespace-nowrap">
                                    Bit-Tool
                                  </div>
                                  {isEditingBeta && (
                                    <button
                                      type="button"
                                      onClick={() => toggleFavorite('bit-tool')}
                                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center z-20 hover:scale-110 cursor-pointer transition-transform"
                                      title={favoriteAppIds.includes('bit-tool') ? "Remove from Favorites" : "Add to Favorites"}
                                    >
                                      <span className="text-[#f59e0b] text-xs leading-none select-none">★</span>
                                    </button>
                                  )}
                                  <a
                                    href={isEditingBeta ? undefined : "https://bit-tool.com/"}
                                    target={isEditingBeta ? undefined : "_blank"}
                                    rel="noopener noreferrer"
                                    onClick={() => !isEditingBeta && handleAppLaunch({ id: 'bit-tool', name: 'Bit-Tool', url: 'https://bit-tool.com/', icon: 'sliders', bg: 'bg-blue-500/10', color: 'text-[#0052cc]' })}
                                    className="p-2.5 rounded-[18px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col items-center justify-center gap-1.5 hover:shadow-xs transition-all group hover:scale-[1.03] cursor-pointer w-full"
                                  >
                                    <div className="w-9 h-9 rounded-full bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center group-hover:scale-105 transition-transform overflow-hidden p-1">
                                      <img src="/tools/bit-tool.png" alt="Bit-Tool" className="w-full h-full object-contain" />
                                    </div>
                                    <span className="launcher-mini-name text-[10.5px] font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap tracking-tight">Bit-Tool</span>
                                  </a>
                                </div>

                                {/* B2Auth */}
                                <div className={`relative group ${isEditingBeta ? 'animate-jiggle-reverse' : ''}`}>
                                  <div className="base-app-tooltip absolute -top-8 left-1/2 z-30 px-2.5 py-1 bg-[#10172a] text-white text-[11px] font-bold rounded-lg shadow-lg whitespace-nowrap">
                                    B2Auth
                                  </div>
                                  {isEditingBeta && (
                                    <button
                                      type="button"
                                      onClick={() => toggleFavorite('b2auth')}
                                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center z-20 hover:scale-110 cursor-pointer transition-transform"
                                      title={favoriteAppIds.includes('b2auth') ? "Remove from Favorites" : "Add to Favorites"}
                                    >
                                      <span className="text-[#f59e0b] text-xs leading-none select-none">★</span>
                                    </button>
                                  )}
                                  <a
                                    href={isEditingBeta ? undefined : "https://www.b2auth.com/"}
                                    target={isEditingBeta ? undefined : "_blank"}
                                    rel="noopener noreferrer"
                                    onClick={() => !isEditingBeta && handleAppLaunch({ id: 'b2auth', name: 'B2Auth', url: 'https://www.b2auth.com/', icon: 'b2auth', bg: 'bg-slate-100', color: 'text-slate-700' })}
                                    className="p-2.5 rounded-[18px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col items-center justify-center gap-1.5 hover:shadow-xs transition-all group hover:scale-[1.03] cursor-pointer w-full"
                                  >
                                    <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center group-hover:scale-105 transition-transform overflow-hidden p-1">
                                      <img src="/tools/b2auth.png" alt="B2Auth" className="w-full h-full object-contain" />
                                    </div>
                                    <span className="launcher-mini-name text-[10.5px] font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap tracking-tight">B2Auth</span>
                                  </a>
                                </div>
                              </div>

                              {/* Row 2: CliksBusiness (Visible when 'all' matching user screenshot) */}
                              {baseFilter === 'all' && (
                                <div className="grid grid-cols-4 gap-2.5 text-center">
                                  <div className={`relative group ${isEditingBeta ? 'animate-jiggle' : ''}`}>
                                    <div className="base-app-tooltip absolute -top-8 left-1/2 z-30 px-2.5 py-1 bg-[#10172a] text-white text-[11px] font-bold rounded-lg shadow-lg whitespace-nowrap">
                                      CliksBusiness
                                    </div>
                                    {isEditingBeta && (
                                      <button
                                        type="button"
                                        onClick={() => toggleFavorite('cliks-bus')}
                                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center z-20 hover:scale-110 cursor-pointer transition-transform"
                                        title={favoriteAppIds.includes('cliks-bus') ? "Remove from Favorites" : "Add to Favorites"}
                                      >
                                        <span className="text-[#f59e0b] text-xs leading-none select-none">★</span>
                                      </button>
                                    )}
                                    <a
                                      href={isEditingBeta ? undefined : "https://www.cliksbusiness.com/"}
                                      target={isEditingBeta ? undefined : "_blank"}
                                      rel="noopener noreferrer"
                                      onClick={() => !isEditingBeta && handleAppLaunch({ id: 'cliks-bus', name: 'CliksBusiness', url: 'https://www.cliksbusiness.com/', icon: 'cliks', bg: 'bg-[#00875a]/10', color: 'text-[#00875a]' })}
                                      className="p-2.5 rounded-[18px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/40 flex flex-col items-center justify-center gap-1.5 hover:shadow-xs transition-all group hover:scale-[1.03] cursor-pointer w-full"
                                    >
                                      <div className="w-9 h-9 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center group-hover:scale-105 transition-transform overflow-hidden p-1">
                                        <img src="/tools/cliks-business.png" alt="CliksBusiness" className="w-full h-full object-contain" />
                                      </div>
                                      <span className="launcher-mini-name text-[10px] font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap tracking-tighter px-0.5">
                                        CliksBus...
                                      </span>
                                    </a>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Coming Soon Beta Labs Card - Centered with rolling spinning star */}
                      <div className="relative pt-6 pb-2 my-auto">
                        {/* Rolling/Spinning 4-pointed Ninja Star Sparkle Icon Badge */}
                        <div className="absolute top-2 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-purple-200/90 dark:border-purple-800/60 shadow-xs flex items-center justify-center text-purple-600 z-10">
                          <div className="animate-spin" style={{ animationDuration: '4s' }}>
                            <svg
                              className="launcher-labs-sparkles-icon text-[#7c3aed] dark:text-[#a855f7]"
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M12 2C12 7.5 7.5 12 2 12C7.5 12 12 16.5 12 22C12 16.5 16.5 12 22 12C16.5 12 12 7.5 12 2Z" />
                              <circle cx="5" cy="5" r="1.5" fill="currentColor" stroke="none" />
                              <line x1="19" y1="17" x2="19" y2="21" strokeWidth="2.2" />
                              <line x1="17" y1="19" x2="21" y2="19" strokeWidth="2.2" />
                            </svg>
                          </div>
                        </div>

                        {/* Coming Soon Card Body */}
                        <div className="rounded-[24px] border border-[#e0e7ff]/80 dark:border-purple-900/40 p-4 pt-6 text-center bg-white dark:bg-[#0c121e] flex flex-col items-center shadow-2xs">
                          <div>
                            <span className="px-3.5 py-1 rounded-full bg-[#f3e8ff] dark:bg-purple-950/60 text-[#8b5cf6] dark:text-purple-300 text-[10px] font-black uppercase tracking-wider inline-block font-sans">
                              BETA LABS RELEASE
                            </span>
                          </div>
                          <h3 className="launcher-labs-title">
                            COMING SOON
                          </h3>
                          <p className="launcher-labs-description">
                            Building the next generation of Beta applications.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Permanently Settled Bottom Footer - Exact match to screenshot */}
                    <div className="py-3 px-4 bg-slate-50/60 dark:bg-slate-950/40 border-t border-slate-100 dark:border-white/5 shrink-0 text-center select-none">
                      <span className="text-[10px] font-semibold tracking-widest text-[#94a3b8] dark:text-slate-500 uppercase">
                        BETA ECOSYSTEM • FUTURE READY
                      </span>
                    </div>
                  </div>
                )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Right Sidebar (56px wide) - Beta signature modern utility rail, perfectly aligns with header tool divider */}
          <div className="w-[56px] h-full flex flex-col items-center pt-0 pb-3 overflow-y-auto custom-scrollbar bg-white dark:bg-[#0a0f1d] shrink-0 select-none border-l border-slate-200/60 dark:border-white/10 overscroll-contain">
            {/* 1. Top Beta "B" Monogram Header Block - Perfectly aligned with subheader h-10 border */}
            <div className="w-full h-10 flex items-center justify-center shrink-0 border-b border-[#dbe3eb] dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  if (isEditingPins) setIsEditingPins(false);
                  setActiveTab(activeTab === 'beta' ? null : 'beta');
                }}
                className="relative group focus:outline-hidden cursor-pointer"
                title="Beta Ecosystem Apps"
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                    activeTab === 'beta'
                      ? 'bg-[#004aad]/10 dark:bg-[#004aad]/25 border-2 border-[#004aad] dark:border-[#38bdf8] shadow-xs scale-105'
                      : 'bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-slate-200/90 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 hover:scale-105 shadow-2xs'
                  }`}
                >
                  <img
                    src="/beta-logo.png"
                    alt="Beta"
                    className="w-4.5 h-4.5 object-contain select-none pointer-events-none drop-shadow-none contrast-105 brightness-100 mix-blend-multiply dark:mix-blend-normal"
                  />
                </div>
                {!activeTab && (
                  <div className="absolute right-14 top-1/2 -translate-y-1/2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-medium px-2.5 py-1 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-50">
                    Beta Apps Hub
                  </div>
                )}
              </button>
            </div>

            {/* EDIT PINS Header Label - Only visible when editing pins */}
            {isEditingPins && (
              <div className="text-[8.5px] font-semibold tracking-tight text-[#8392a5] dark:text-slate-400 uppercase text-center mt-2 mb-1 whitespace-nowrap select-none font-sans leading-none animate-in fade-in duration-200">
                EDIT PINS
              </div>
            )}

            {/* List of active application icons stacked vertically */}
            <div className="flex flex-col gap-2 items-center w-full pt-2">
              {/* All available tools that can be pinned/unpinned */}
              {[
                {
                  id: 'calendar',
                  label: 'Calendar',
                  icon: (
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="17" rx="3" />
                      <line x1="16" y1="2" x2="16" y2="6" strokeWidth="2.2" />
                      <line x1="8" y1="2" x2="8" y2="6" strokeWidth="2.2" />
                      <line x1="3" y1="9" x2="21" y2="9" strokeWidth="2" />
                    </svg>
                  ),
                  color: 'text-[#e69500] dark:text-[#f59e0b]',
                  bg: 'bg-[#fef9c3]/70 dark:bg-amber-950/20',
                  borderActive: 'border-2 border-[#e69500] bg-[#fef9c3]/70 text-[#e69500]',
                  borderInactive: 'border border-dashed border-[#cbd5e1] dark:border-white/20 bg-transparent text-[#94a3b8] dark:text-slate-500',
                  activeBg: 'bg-[#f59e0b] text-white',
                },
                {
                  id: 'calc',
                  label: 'Calculator',
                  icon: (
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="4" y="3" width="16" height="18" rx="3" />
                      <line x1="8" y1="7" x2="16" y2="7" strokeWidth="2" />
                      <circle cx="8.5" cy="11.5" r="0.75" fill="currentColor" stroke="none" />
                      <circle cx="12" cy="11.5" r="0.75" fill="currentColor" stroke="none" />
                      <circle cx="15.5" cy="11.5" r="0.75" fill="currentColor" stroke="none" />
                      <circle cx="8.5" cy="14.5" r="0.75" fill="currentColor" stroke="none" />
                      <circle cx="12" cy="14.5" r="0.75" fill="currentColor" stroke="none" />
                      <line x1="15.5" y1="13.5" x2="15.5" y2="17.5" strokeWidth="2" />
                      <circle cx="8.5" cy="17.5" r="0.75" fill="currentColor" stroke="none" />
                      <circle cx="12" cy="17.5" r="0.75" fill="currentColor" stroke="none" />
                    </svg>
                  ),
                  color: 'text-[#059669] dark:text-[#10b981]',
                  bg: 'bg-[#ecfdf5] dark:bg-emerald-950/20',
                  borderActive: 'border-2 border-[#059669] bg-[#ecfdf5] text-[#059669]',
                  borderInactive: 'border border-dashed border-[#cbd5e1] dark:border-white/20 bg-transparent text-[#94a3b8] dark:text-slate-500',
                  activeBg: 'bg-[#10b981] text-white',
                },
                {
                  id: 'contacts',
                  label: 'Contacts',
                  icon: (
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="4" y="4" width="16" height="16" rx="3" />
                      <line x1="9" y1="2" x2="9" y2="4.5" strokeWidth="2.2" />
                      <line x1="15" y1="2" x2="15" y2="4.5" strokeWidth="2.2" />
                      <circle cx="12" cy="10.5" r="2.2" strokeWidth="2" />
                      <path d="M7.5 17c0-2.3 2-3.8 4.5-3.8s4.5 1.5 4.5 3.8" strokeWidth="2" />
                    </svg>
                  ),
                  color: 'text-[#2563eb] dark:text-[#3b82f6]',
                  bg: 'bg-[#eff6ff] dark:bg-blue-950/20',
                  borderActive: 'border-2 border-[#2563eb] bg-[#eff6ff] text-[#2563eb]',
                  borderInactive: 'border border-dashed border-[#cbd5e1] dark:border-white/20 bg-transparent text-[#94a3b8] dark:text-slate-500',
                  activeBg: 'bg-[#2563eb] text-white',
                },
                {
                  id: 'keyboard',
                  label: 'Keyboard & Hotkeys',
                  icon: (
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="6" width="18" height="12" rx="3" />
                      <circle cx="7" cy="10" r="0.75" fill="currentColor" stroke="none" />
                      <circle cx="10.5" cy="10" r="0.75" fill="currentColor" stroke="none" />
                      <circle cx="14" cy="10" r="0.75" fill="currentColor" stroke="none" />
                      <circle cx="17" cy="10" r="0.75" fill="currentColor" stroke="none" />
                      <line x1="7" y1="14" x2="17" y2="14" strokeWidth="2" />
                    </svg>
                  ),
                  color: 'text-[#7c3aed] dark:text-[#8b5cf6]',
                  bg: 'bg-[#f5f3ff] dark:bg-purple-950/20',
                  borderActive: 'border-2 border-[#7c3aed] bg-[#f5f3ff] text-[#7c3aed]',
                  borderInactive: 'border border-dashed border-[#cbd5e1] dark:border-white/20 bg-transparent text-[#94a3b8] dark:text-slate-500',
                  activeBg: 'bg-[#7c3aed] text-white',
                },
                {
                  id: 'tasks',
                  label: 'Notes & Tasks',
                  icon: (
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                  ),
                  color: 'text-[#db2777] dark:text-[#f43f5e]',
                  bg: 'bg-[#fdf2f8] dark:bg-pink-950/20',
                  borderActive: 'border-2 border-[#db2777] bg-[#fdf2f8] text-[#db2777]',
                  borderInactive: 'border border-dashed border-[#cbd5e1] dark:border-white/20 bg-transparent text-[#94a3b8] dark:text-slate-500',
                  activeBg: 'bg-[#db2777] text-white',
                },
                {
                  id: 'gtasks',
                  label: 'Tasks',
                  icon: (
                    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M9 12l2 2 4-4" />
                    </svg>
                  ),
                  color: 'text-[#1a73e8] dark:text-[#60a5fa]',
                  bg: 'bg-[#eff6ff] dark:bg-blue-950/20',
                  borderActive: 'border-2 border-[#1a73e8] bg-[#eff6ff] text-[#1a73e8]',
                  borderInactive: 'border border-dashed border-[#cbd5e1] dark:border-white/20 bg-transparent text-[#94a3b8] dark:text-slate-500',
                  activeBg: 'bg-[#1a73e8] text-white',
                },
              ].map((tool) => {
                const isPinned = pinnedToolIds.includes(tool.id);
                // When not in edit mode, STRICTLY ONLY show pinned items! Unpinned items are completely hidden!
                if (!isEditingPins && !isPinned) return null;

                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      if (isEditingPins) {
                        togglePin(tool.id);
                      } else {
                        setActiveTab(activeTab === tool.id ? null : (tool.id as any));
                      }
                    }}
                    className="relative group focus:outline-hidden cursor-pointer"
                  >
                    {tool.id === 'gtasks' && gTasks.filter((t) => !t.completed).length > 0 && !isEditingPins && (
                      <span className="absolute -top-1 -right-1 z-10 min-w-[16px] h-4 px-1 rounded-full bg-[#FF5201] text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                        {gTasks.filter((t) => !t.completed).length}
                      </span>
                    )}
                    {tool.id === 'gtasks' && hasDueReminder && !isEditingPins && (
                      <span
                        title="Task reminder due"
                        className="absolute -bottom-1 -right-1 z-10 w-3.5 h-3.5 rounded-full bg-[#0A3161] text-white text-[8px] flex items-center justify-center shadow-xs"
                      >
                        🔔
                      </span>
                    )}
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${isEditingPins
                          ? isPinned
                            ? `${tool.borderActive} shadow-xs scale-100`
                            : 'border-2 border-dashed border-[#cbd5e1] dark:border-white/20 bg-transparent text-[#94a3b8] dark:text-slate-500 hover:border-slate-400 opacity-70'
                          : activeTab === tool.id
                            ? `${tool.activeBg} shadow-[0_4px_14px_rgba(0,0,0,0.15)] scale-105 border border-transparent`
                            : `${tool.bg} border border-transparent ${tool.color} hover:scale-105 shadow-xs`
                        }`}
                    >
                      {tool.icon}
                    </div>

                    {/* Tooltip */}
                    {!activeTab && (
                      <div className="absolute right-14 top-1/2 -translate-y-1/2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-medium px-2.5 py-1 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-50">
                        {isEditingPins ? (isPinned ? `Remove ${tool.label}` : `Add ${tool.label}`) : tool.label}
                      </div>
                    )}
                  </button>
                );
              })}

              {/* Single morphing button: '+' when closed, '✓' when editing pins */}
              <button
                type="button"
                onClick={() => setIsEditingPins(!isEditingPins)}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer hover:scale-105 relative group mt-0.5 ${isEditingPins
                    ? 'bg-[#ff6325] hover:bg-[#e0531c] text-white shadow-[0_4px_14px_rgba(255,99,37,0.4)] border border-[#ff6325]'
                    : 'border border-slate-200/90 dark:border-white/10 hover:border-[#ff6325] dark:hover:border-[#ff6325] bg-white dark:bg-white/5 hover:bg-orange-50/50 dark:hover:bg-orange-950/20 text-slate-500 hover:text-[#ff6325] dark:text-slate-400 dark:hover:text-[#ff6325] shadow-2xs'
                  }`}
                title={isEditingPins ? "Save Pinned Tools" : "Customize Pinned Tools"}
              >
                {isEditingPins ? (
                  <Check size={20} className="stroke-[2.5]" />
                ) : (
                  <Plus size={18} className="stroke-[2]" />
                )}
                {!activeTab && (
                  <div className="absolute right-14 top-1/2 -translate-y-1/2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-medium px-2.5 py-1 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-50">
                    {isEditingPins ? "Done / Save Pins" : "Customize Pins"}
                  </div>
                )}
              </button>
            </div>

            {/* Bottom Actions: Pencil Icon to Edit Pins + Controls */}
            <div className="mt-auto flex flex-col gap-2 items-center w-full">
              {/* Subtle Divider */}
              <div className="w-8 h-[1px] bg-slate-200/80 dark:bg-white/10 mb-0.5 shrink-0" />

              {/* Pencil Icon Button: Stable styling matching screenshot without color shift on click */}
              <button
                type="button"
                onClick={() => setIsEditingPins(!isEditingPins)}
                className="w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer hover:scale-105 active:scale-95 relative group border border-slate-200/90 dark:border-white/10 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 shadow-2xs"
                title={isEditingPins ? "Done Editing Pins" : "Edit Pinned Icons"}
              >
                <svg className="w-5 h-5 stroke-[2] text-slate-600 dark:text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                {!activeTab && (
                  <div className="absolute right-14 top-1/2 -translate-y-1/2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-medium px-2.5 py-1 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-50">
                    {isEditingPins ? "Done Editing" : "Edit Pins"}
                  </div>
                )}
              </button>

              {/* Sliders / Utility Settings Button - Bokspot Theme */}
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-slate-50 dark:bg-white/5 hover:bg-orange-50 dark:hover:bg-orange-950/20 border border-slate-200/80 dark:border-white/10 hover:border-[#ff6325]/40 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-[#ff6325] transition-all cursor-pointer shadow-2xs hover:scale-105 relative group"
                title="Toggle Utility Panel"
              >
                <svg className="w-5 h-5 stroke-[2] group-hover:text-[#ff6325] transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="4" y1="21" x2="4" y2="14" />
                  <line x1="4" y1="10" x2="4" y2="3" />
                  <line x1="12" y1="21" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12" y2="3" />
                  <line x1="20" y1="21" x2="20" y2="16" />
                  <line x1="20" y1="12" x2="20" y2="3" />
                  <line x1="1" y1="14" x2="7" y2="14" />
                  <line x1="9" y1="8" x2="15" y2="8" />
                  <line x1="17" y1="16" x2="23" y2="16" />
                </svg>
                {!activeTab && (
                  <div className="absolute right-14 top-1/2 -translate-y-1/2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-medium px-2.5 py-1 rounded-lg shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-50">
                    Close Rails
                  </div>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Floating Virtual Keyboard - Can drag anywhere across the screen, rendered independently without drawer side panel */}
      <AnimatePresence>
        {activeTab === 'keyboard' && (
          <motion.div
            key="floating-virtual-keyboard"
            drag
            dragMomentum={false}
            onDragStart={() => {
              setIsKeyboardDragging(true);
            }}
            onDragEnd={() => {
              setIsKeyboardDragging(false);
            }}
            onMouseDown={(e) => {
              // Prevent keyboard buttons from taking focus away from page inputs
              const target = e.target as HTMLElement;
              if (target && !target.closest('input') && !target.closest('textarea')) {
                e.preventDefault();
              }
            }}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.16 }}
            className={`keyboard-floating-window fixed z-[10005] bottom-10 right-20 sm:right-28 w-[95vw] sm:w-[620px] max-w-[620px] bg-white dark:bg-[#0c121e] rounded-3xl border border-slate-200/90 dark:border-white/10 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)] overflow-hidden select-none flex flex-col font-sans ${
              isKeyboardDragging ? 'keyboard-dragging-active' : ''
            }`}
          >
            {/* Draggable Header - Open hand on hover, closed hand on drag */}
            <div
              className="keyboard-drag-header h-12 px-5 bg-white dark:bg-[#0c121e] flex items-center justify-between select-none"
            >
            <div className="flex items-center gap-2.5 pointer-events-none select-none">
              <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-[#2563eb] flex items-center justify-center">
                <Keyboard size={17} />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white font-sans tracking-tight">
                Virtual Keyboard
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab(null)}
                className="w-7 h-7 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
                title="Close Keyboard"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Virtual Keyboard Keys - Clean matching user screenshot */}
          <div className="px-5 pb-5 pt-1 bg-white dark:bg-[#0c121e] flex flex-col gap-2">
            {(() => {
              const isUpper = (isCapsActive && !isShiftActive) || (!isCapsActive && isShiftActive);

              return (
                <>
                  {/* Row 1: Esc, Numbers, Backspace */}
                  <div className="flex items-center gap-1 w-full">
                    <button
                      type="button"
                      onClick={() => setActiveTab(null)}
                      className="h-9 px-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-xs font-bold text-slate-700 dark:text-slate-200 transition-all shadow-2xs cursor-pointer select-none"
                    >
                      Esc
                    </button>
                    {[
                      { main: '1', shift: '!' },
                      { main: '2', shift: '@' },
                      { main: '3', shift: '#' },
                      { main: '4', shift: '$' },
                      { main: '5', shift: '%' },
                      { main: '6', shift: '^' },
                      { main: '7', shift: '&' },
                      { main: '8', shift: '*' },
                      { main: '9', shift: '(' },
                      { main: '0', shift: ')' },
                      { main: '-', shift: '_' },
                      { main: '=', shift: '+' },
                    ].map((k) => (
                      <button
                        key={k.main}
                        type="button"
                        onClick={() => handleKeyPress(isShiftActive ? k.shift : k.main)}
                        className="h-9 flex-1 min-w-[24px] rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 flex flex-col items-center justify-center transition-all shadow-2xs cursor-pointer select-none"
                      >
                        <span
                          className={`text-[9px] leading-none transition-colors ${
                            isShiftActive
                              ? 'text-[#0A3161] dark:text-blue-400 font-extrabold'
                              : 'text-slate-400 dark:text-slate-500 font-semibold'
                          }`}
                        >
                          {k.shift}
                        </span>
                        <span
                          className={`text-[11px] leading-none mt-0.5 transition-colors ${
                            isShiftActive
                              ? 'text-slate-400 dark:text-slate-500 font-medium'
                              : 'text-slate-800 dark:text-white font-bold'
                          }`}
                        >
                          {k.main}
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleBackspace}
                      className="h-9 px-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-xs font-bold text-slate-800 dark:text-slate-100 transition-all shadow-2xs cursor-pointer select-none"
                    >
                      Backspace
                    </button>
                  </div>

                  {/* Row 2: Tab, QWERTY, Brackets */}
                  <div className="flex items-center gap-1 w-full">
                    <button
                      type="button"
                      onClick={() => handleKeyPress('  ')}
                      className="h-9 px-3 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-xs font-bold text-slate-700 dark:text-slate-200 transition-all shadow-2xs cursor-pointer select-none"
                    >
                      Tab
                    </button>
                    {['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'].map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => handleKeyPress(isUpper ? letter : letter.toLowerCase())}
                        className="h-9 flex-1 min-w-[24px] rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 flex items-center justify-center text-xs font-bold text-slate-800 dark:text-white transition-all shadow-2xs cursor-pointer select-none"
                      >
                        {letter}
                      </button>
                    ))}
                    {[
                      { main: '[', shift: '{' },
                      { main: ']', shift: '}' },
                    ].map((k) => (
                      <button
                        key={k.main}
                        type="button"
                        onClick={() => handleKeyPress(isShiftActive ? k.shift : k.main)}
                        className="h-9 flex-1 min-w-[24px] rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 flex flex-col items-center justify-center transition-all shadow-2xs cursor-pointer select-none"
                      >
                        <span
                          className={`text-[9px] leading-none transition-colors ${
                            isShiftActive
                              ? 'text-[#0A3161] dark:text-blue-400 font-extrabold'
                              : 'text-slate-400 dark:text-slate-500 font-semibold'
                          }`}
                        >
                          {k.shift}
                        </span>
                        <span
                          className={`text-[11px] leading-none mt-0.5 transition-colors ${
                            isShiftActive
                              ? 'text-slate-400 dark:text-slate-500 font-medium'
                              : 'text-slate-800 dark:text-white font-bold'
                          }`}
                        >
                          {k.main}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Row 3: Caps Lock, ASDF, Symbols, Enter */}
                  <div className="flex items-center gap-1 w-full">
                    <button
                      type="button"
                      onClick={() => setIsCapsActive(!isCapsActive)}
                      className={`h-9 px-3 rounded-full border text-xs font-bold transition-all shadow-2xs cursor-pointer select-none ${
                        isCapsActive
                          ? 'bg-[#0A3161]/15 text-[#0A3161] border-[#0A3161]/40 dark:bg-[#0A3161]/30 dark:text-blue-300 dark:border-blue-400/50 shadow-xs'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] text-slate-800 dark:text-slate-100 active:scale-95'
                      }`}
                    >
                      Caps Lock
                    </button>
                    {['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'].map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => handleKeyPress(isUpper ? letter : letter.toLowerCase())}
                        className="h-9 flex-1 min-w-[24px] rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 flex items-center justify-center text-xs font-bold text-slate-800 dark:text-white transition-all shadow-2xs cursor-pointer select-none"
                      >
                        {letter}
                      </button>
                    ))}
                    {[
                      { main: ';', shift: ':' },
                      { main: "'", shift: '"' },
                    ].map((k) => (
                      <button
                        key={k.main}
                        type="button"
                        onClick={() => handleKeyPress(isShiftActive ? k.shift : k.main)}
                        className="h-9 flex-1 min-w-[24px] rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 flex flex-col items-center justify-center transition-all shadow-2xs cursor-pointer select-none"
                      >
                        <span
                          className={`text-[9px] leading-none transition-colors ${
                            isShiftActive
                              ? 'text-[#0A3161] dark:text-blue-400 font-extrabold'
                              : 'text-slate-400 dark:text-slate-500 font-semibold'
                          }`}
                        >
                          {k.shift}
                        </span>
                        <span
                          className={`text-[11px] leading-none mt-0.5 transition-colors ${
                            isShiftActive
                              ? 'text-slate-400 dark:text-slate-500 font-medium'
                              : 'text-slate-800 dark:text-white font-bold'
                          }`}
                        >
                          {k.main}
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleKeyPress('\n')}
                      className="h-9 px-4 rounded-full bg-[#0A3161] hover:brightness-110 active:brightness-95 active:scale-95 text-white font-bold text-xs transition-all shadow-xs cursor-pointer select-none"
                    >
                      Enter
                    </button>
                  </div>

                  {/* Row 4: Shift, ZXCV, Symbols, Shift */}
                  <div className="flex items-center gap-1 w-full">
                    <button
                      type="button"
                      onClick={() => setIsShiftActive(!isShiftActive)}
                      className={`h-9 px-3 rounded-full border text-xs font-bold transition-all shadow-2xs cursor-pointer select-none flex items-center gap-1 ${
                        isShiftActive
                          ? 'bg-[#0A3161]/15 text-[#0A3161] border-[#0A3161]/40 dark:bg-[#0A3161]/30 dark:text-blue-300 dark:border-blue-400/50 shadow-xs'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] text-slate-800 dark:text-slate-100 active:scale-95'
                      }`}
                    >
                      <span>↑</span>
                      <span>Shift</span>
                    </button>
                    {['Z', 'X', 'C', 'V', 'B', 'N', 'M'].map((letter) => (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => handleKeyPress(isUpper ? letter : letter.toLowerCase())}
                        className="h-9 flex-1 min-w-[24px] rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 flex items-center justify-center text-xs font-bold text-slate-800 dark:text-white transition-all shadow-2xs cursor-pointer select-none"
                      >
                        {letter}
                      </button>
                    ))}
                    {[
                      { main: ',', shift: '<' },
                      { main: '.', shift: '>' },
                      { main: '/', shift: '?' },
                    ].map((k) => (
                      <button
                        key={k.main}
                        type="button"
                        onClick={() => handleKeyPress(isShiftActive ? k.shift : k.main)}
                        className="h-9 flex-1 min-w-[24px] rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 flex flex-col items-center justify-center transition-all shadow-2xs cursor-pointer select-none"
                      >
                        <span
                          className={`text-[9px] leading-none transition-colors ${
                            isShiftActive
                              ? 'text-[#0A3161] dark:text-blue-400 font-extrabold'
                              : 'text-slate-400 dark:text-slate-500 font-semibold'
                          }`}
                        >
                          {k.shift}
                        </span>
                        <span
                          className={`text-[11px] leading-none mt-0.5 transition-colors ${
                            isShiftActive
                              ? 'text-slate-400 dark:text-slate-500 font-medium'
                              : 'text-slate-800 dark:text-white font-bold'
                          }`}
                        >
                          {k.main}
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setIsShiftActive(!isShiftActive)}
                      className={`h-9 px-3 rounded-full border text-xs font-bold transition-all shadow-2xs cursor-pointer select-none flex items-center gap-1 ${
                        isShiftActive
                          ? 'bg-[#0A3161]/15 text-[#0A3161] border-[#0A3161]/40 dark:bg-[#0A3161]/30 dark:text-blue-300 dark:border-blue-400/50 shadow-xs'
                          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] text-slate-800 dark:text-slate-100 active:scale-95'
                      }`}
                    >
                      <span>↑</span>
                      <span>Shift</span>
                    </button>
                  </div>

                  {/* Row 5: Ctrl, Alt, Space, Alt, Ctrl, Arrows */}
                  <div className="flex items-center gap-1 w-full">
                    <button
                      type="button"
                      className="h-9 px-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-xs font-bold text-slate-700 dark:text-slate-300 transition-all shadow-2xs cursor-pointer select-none"
                    >
                      Ctrl
                    </button>
                    <button
                      type="button"
                      className="h-9 px-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-xs font-bold text-slate-700 dark:text-slate-300 transition-all shadow-2xs cursor-pointer select-none"
                    >
                      Alt
                    </button>
                    <button
                      type="button"
                      onClick={() => handleKeyPress(' ')}
                      className="h-9 flex-1 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-98 text-xs font-bold text-slate-700 dark:text-slate-200 transition-all shadow-2xs cursor-pointer select-none flex items-center justify-center tracking-wide"
                    >
                      Space
                    </button>
                    <button
                      type="button"
                      className="h-9 px-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-xs font-bold text-slate-700 dark:text-slate-300 transition-all shadow-2xs cursor-pointer select-none"
                    >
                      Alt
                    </button>
                    <button
                      type="button"
                      className="h-9 px-2.5 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-xs font-bold text-slate-700 dark:text-slate-300 transition-all shadow-2xs cursor-pointer select-none"
                    >
                      Ctrl
                    </button>
                    <button
                      type="button"
                      onClick={() => handleKeyPress('◀')}
                      className="h-9 w-8 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-slate-700 dark:text-slate-300 transition-all shadow-2xs flex items-center justify-center cursor-pointer select-none"
                    >
                      <ChevronLeft size={16} strokeWidth={2.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleKeyPress('▼')}
                      className="h-9 w-8 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-slate-700 dark:text-slate-300 transition-all shadow-2xs flex items-center justify-center cursor-pointer select-none"
                    >
                      <ChevronDown size={16} strokeWidth={2.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleKeyPress('▲')}
                      className="h-9 w-8 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-slate-700 dark:text-slate-300 transition-all shadow-2xs flex items-center justify-center cursor-pointer select-none"
                    >
                      <ChevronUp size={16} strokeWidth={2.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleKeyPress('▶')}
                      className="h-9 w-8 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161d2b] hover:bg-slate-50 dark:hover:bg-[#20293d] active:scale-95 text-slate-700 dark:text-slate-300 transition-all shadow-2xs flex items-center justify-center cursor-pointer select-none"
                    >
                      <ChevronRight size={16} strokeWidth={2.5} />
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </motion.div>
      )}
      </AnimatePresence>
      {/* In-App Task Reminder Toast */}
      {reminderToast && (
        <div className="fixed bottom-5 right-20 z-[100] px-4 py-2.5 rounded-xl bg-[#0A3161] text-white text-xs font-medium shadow-xl flex items-center gap-3 border border-white/10">
          <span className="text-[#FF5201] font-bold">🔔</span>
          <span>{reminderToast}</span>
          <button
            type="button"
            onClick={() => {
              setReminderToast(null);
              setHasDueReminder(false);
            }}
            className="text-slate-300 hover:text-white ml-1"
            aria-label="Dismiss reminder"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </>
  );
}

// Simple internal icon to avoid Lucide resolution differences
function ChevronDownIcon({ size = 16, className = "" }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
