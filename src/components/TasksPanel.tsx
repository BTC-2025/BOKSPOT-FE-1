'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Check,
  Plus,
  Star,
  Pencil,
  Trash2,
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronRight,
  X,
  CheckCircle2,
  Sparkles,
  RotateCcw,
  FileText,
  ListChecks,
  Search,
  GripVertical,
  Repeat,
  Bell,
  Mic,
  MicOff,
  LayoutTemplate,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useBookingFlowStore } from '../lib/store';
import { CHECKLIST_TEMPLATES } from '../lib/taskTemplates';
import {
  TaskRecord,
  TaskListRecord,
  SubtaskItem,
  DEFAULT_TASK_LISTS,
} from '../lib/tasksStore';

export type { TaskRecord, TaskListRecord, SubtaskItem };

interface TasksPanelProps {
  tasks: TaskRecord[];
  lists?: TaskListRecord[];
  activeListId?: string;
  onSelectList?: (listId: string) => void;
  onClose: () => void;
  onAddTask: (task: TaskRecord) => void;
  onUpdateTask: (id: string, patch: Partial<TaskRecord>) => void;
  onDeleteTask: (id: string) => void;
  onReorderTasks?: (orderedIds: string[]) => void;
  onClearCompleted: (listId?: string) => void;
}

const SUGGESTION_CHIPS = [
  'Pay balance amount',
  'Confirm venue',
  'Carry ID proof',
];

function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getOffsetDateStr(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function parseDueAt(dueAt?: string | null): { dueDate?: string; dueTime?: string } {
  if (!dueAt) return {};
  const d = new Date(dueAt);
  if (Number.isNaN(d.getTime())) return {};
  const dueDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dueTime = hh !== '00' || mm !== '00' ? `${hh}:${mm}` : undefined;
  return { dueDate, dueTime };
}

function toDueAtIso(dueDate?: string, dueTime?: string): string | null {
  if (!dueDate) return null;
  const timePart = dueTime ? `${dueTime}:00` : '00:00:00';
  const d = new Date(`${dueDate}T${timePart}`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function getNextRepeatDueAt(currentDueAt: string | null | undefined, repeat: string): string {
  const base = currentDueAt ? new Date(currentDueAt) : new Date();
  const d = Number.isNaN(base.getTime()) ? new Date() : new Date(base.getTime());
  if (repeat === 'daily') {
    d.setDate(d.getDate() + 1);
  } else if (repeat === 'weekly') {
    d.setDate(d.getDate() + 7);
  } else if (repeat === 'monthly') {
    const origDay = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(origDay, maxDay));
  }
  return d.toISOString();
}

function formatDueChip(dueAt?: string | null): { label: string; isOverdue: boolean } | null {
  const { dueDate, dueTime } = parseDueAt(dueAt);
  if (!dueDate) return null;
  const today = getTodayStr();
  const tomorrow = getOffsetDateStr(1);

  let isOverdue = false;
  if (dueDate < today) {
    isOverdue = true;
  } else if (dueDate === today && dueTime) {
    const now = new Date();
    const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (dueTime < nowTime) isOverdue = true;
  }

  let dateLabel = '';
  if (isOverdue) {
    dateLabel = 'Overdue';
  } else if (dueDate === today) {
    dateLabel = 'Today';
  } else if (dueDate === tomorrow) {
    dateLabel = 'Tomorrow';
  } else {
    const [y, m, d] = dueDate.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    dateLabel = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  const label = dueTime ? `${dateLabel}, ${dueTime}` : dateLabel;
  return { label, isOverdue };
}

export default function TasksPanel({
  tasks,
  lists = DEFAULT_TASK_LISTS,
  activeListId = 'my-tasks',
  onSelectList,
  onClose,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onReorderTasks,
  onClearCompleted,
}: TasksPanelProps) {
  const [newTitle, setNewTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newDueTime, setNewDueTime] = useState('');
  const [showAddDatePicker, setShowAddDatePicker] = useState(false);
  const [showListDropdown, setShowListDropdown] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});

  const [completingIds, setCompletingIds] = useState<Record<string, boolean>>({});
  const [showCompleted, setShowCompleted] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'starred' | 'date' | 'manual'>('starred');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<'en-IN' | 'ta-IN'>('en-IN');

  const router = useRouter();
  const { bookings } = useBookingFlowStore();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SR) setVoiceSupported(true);
    }
  }, []);

  const urgentNudge = useMemo(() => {
    for (const b of bookings) {
      if (b.status === 'CANCELLED' || b.status === 'COMPLETED') continue;
      const isFull = (b.payMode || '').toLowerCase().includes('full');
      const bal =
        typeof b.balanceAtVenue === 'number'
          ? b.balanceAtVenue
          : typeof b.advancePaid === 'number'
          ? Math.max(0, (b.amount || 0) - b.advancePaid)
          : 0;
      if (!isFull && bal > 0) {
        return {
          ref: b.ref,
          text: `Balance ₹${bal.toLocaleString('en-IN')} due for ${b.serviceName} (${b.ref})`,
        };
      }
    }
    return null;
  }, [bookings]);

  const handleVoiceAdd = () => {
    if (typeof window === 'undefined') return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    const recognition = new SR();
    recognition.lang = voiceLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setIsListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setNewTitle(transcript);
        addInputRef.current?.focus();
      }
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const applyChecklistTemplate = (tplId: string) => {
    const tpl = CHECKLIST_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    const nowIso = new Date().toISOString();
    tpl.items.forEach((item, idx) => {
      onAddTask({
        id: `gt-tpl-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        title: item,
        notes: `From ${tpl.label} template`,
        subtasks: [],
        dueAt: null,
        starred: false,
        completed: false,
        completedAt: null,
        repeat: 'none',
        position: idx,
        listId: activeListId,
        bookingId: null,
        source: 'manual',
        autoKey: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    });
    setShowTemplates(false);
  };

  const [deletedToast, setDeletedToast] = useState<{ task: TaskRecord; timerId: number } | null>(null);

  const addInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (deletedToast?.timerId) window.clearTimeout(deletedToast.timerId);
    };
  }, [deletedToast]);

  const currentList = useMemo(
    () => lists.find((l) => l.id === activeListId) || lists[0] || DEFAULT_TASK_LISTS[0],
    [lists, activeListId]
  );

  const listTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if ((t.listId || 'my-tasks') !== activeListId) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.notes || '').toLowerCase().includes(q)
      );
    });
  }, [tasks, activeListId, searchQuery]);

  const activeTasks = useMemo(() => {
    return [...listTasks]
      .filter((t) => !t.completed)
      .sort((a, b) => {
        if (sortBy === 'manual') {
          return (a.position ?? 0) - (b.position ?? 0);
        }
        if (sortBy === 'date') {
          if (a.dueAt && b.dueAt) return a.dueAt.localeCompare(b.dueAt);
          if (a.dueAt) return -1;
          if (b.dueAt) return 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        // 'starred'
        if (a.starred !== b.starred) return a.starred ? -1 : 1;
        if (a.dueAt && b.dueAt) return a.dueAt.localeCompare(b.dueAt);
        if (a.dueAt) return -1;
        if (b.dueAt) return 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [listTasks, sortBy]);

  const completedTasks = useMemo(() => {
    return listTasks
      .filter((t) => t.completed)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [listTasks]);

  const handleAddTask = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;

    const nowIso = new Date().toISOString();
    const task: TaskRecord = {
      id: `gt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: trimmed,
      notes: '',
      subtasks: [],
      dueAt: toDueAtIso(newDueDate || undefined, newDueTime || undefined),
      starred: false,
      completed: false,
      completedAt: null,
      repeat: 'none',
      position: 0,
      listId: activeListId,
      bookingId: null,
      source: 'manual',
      autoKey: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    onAddTask(task);
    setNewTitle('');
    setNewDueDate('');
    setNewDueTime('');
    setShowAddDatePicker(false);
    requestAnimationFrame(() => addInputRef.current?.focus());
  };

  const handleToggleDone = (task: TaskRecord) => {
    if (!task.completed) {
      setCompletingIds((prev) => ({ ...prev, [task.id]: true }));
      window.setTimeout(() => {
        onUpdateTask(task.id, { completed: true, completedAt: new Date().toISOString() });
        if (task.repeat && task.repeat !== 'none') {
          const nowIso = new Date().toISOString();
          onAddTask({
            ...task,
            id: `gt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            completed: false,
            completedAt: null,
            remindedAt: null,
            dueAt: getNextRepeatDueAt(task.dueAt, task.repeat),
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
        setCompletingIds((prev) => {
          const next = { ...prev };
          delete next[task.id];
          return next;
        });
      }, 260);
    } else {
      onUpdateTask(task.id, { completed: false, completedAt: null });
    }
  };

  const handleToggleStar = (task: TaskRecord) => {
    onUpdateTask(task.id, { starred: !task.starred });
  };

  const handleToggleReminder = async (task: TaskRecord) => {
    const nextEnabled = !task.reminderEnabled;
    if (nextEnabled && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore permission errors
      }
    }
    onUpdateTask(task.id, {
      reminderEnabled: nextEnabled,
      remindedAt: nextEnabled ? null : task.remindedAt,
    });
  };

  const startInlineEdit = (task: TaskRecord) => {
    setEditingId(task.id);
    setEditingTitle(task.title);
  };

  const saveInlineEdit = () => {
    if (!editingId) return;
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onUpdateTask(editingId, { title: trimmed });
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const cancelInlineEdit = () => {
    setEditingId(null);
    setEditingTitle('');
  };

  const handleDeleteTask = (task: TaskRecord) => {
    if (deletedToast?.timerId) window.clearTimeout(deletedToast.timerId);
    onDeleteTask(task.id);
    const timerId = window.setTimeout(() => {
      setDeletedToast(null);
    }, 5000);
    setDeletedToast({ task, timerId });
  };

  const handleUndoDelete = () => {
    if (!deletedToast) return;
    window.clearTimeout(deletedToast.timerId);
    onAddTask(deletedToast.task);
    setDeletedToast(null);
  };

  const toggleExpand = (taskId: string) => {
    setExpandedTaskIds((prev) => ({ ...prev, [taskId]: !prev[taskId] }));
  };

  const handleAddSubtask = (task: TaskRecord) => {
    const draft = (subtaskDrafts[task.id] || '').trim();
    if (!draft) return;
    const nextSubtasks: SubtaskItem[] = [
      ...(task.subtasks || []),
      { id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, title: draft, done: false },
    ];
    onUpdateTask(task.id, { subtasks: nextSubtasks });
    setSubtaskDrafts((prev) => ({ ...prev, [task.id]: '' }));
  };

  const handleToggleSubtask = (task: TaskRecord, subId: string) => {
    const nextSubtasks = (task.subtasks || []).map((s) =>
      s.id === subId ? { ...s, done: !s.done } : s
    );
    onUpdateTask(task.id, { subtasks: nextSubtasks });
  };

  const handleDeleteSubtask = (task: TaskRecord, subId: string) => {
    const nextSubtasks = (task.subtasks || []).filter((s) => s.id !== subId);
    onUpdateTask(task.id, { subtasks: nextSubtasks });
  };

  const handleDropOnTask = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    const ids = activeTasks.map((t) => t.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const reordered = [...ids];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setSortBy('manual');
    onReorderTasks?.(reordered);
    setDraggedId(null);
    setDragOverId(null);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-white dark:bg-[#0c121e] relative">
      {/* Header with List Dropdown */}
      <div className="flex items-center justify-between h-10 px-4 border-b border-[#dbe3eb] dark:border-white/10 shrink-0 relative">
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowListDropdown((v) => !v)}
            aria-label="Select task list"
            className="flex items-center gap-2 py-1 px-1.5 -ml-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <div className="h-6 w-6 rounded-lg bg-[#0A3161]/10 dark:bg-[#0A3161]/40 text-[#0A3161] dark:text-blue-300 flex items-center justify-center">
              <CheckCircle2 size={14} />
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#0A3161] dark:text-white">
              TASKS • {currentList.name}
            </span>
            <ChevronDown size={13} className="text-slate-400" />
          </button>

          {showListDropdown && (
            <div className="absolute left-0 top-9 z-30 w-44 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-lg py-1">
              {lists.map((list) => {
                const count = tasks.filter(
                  (t) => !t.completed && (t.listId || 'my-tasks') === list.id
                ).length;
                const isSelected = list.id === activeListId;
                return (
                  <button
                    key={list.id}
                    type="button"
                    onClick={() => {
                      onSelectList?.(list.id);
                      setShowListDropdown(false);
                    }}
                    className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between transition-colors ${
                      isSelected
                        ? 'bg-[#FF5201]/10 text-[#FF5201] font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>{list.name}</span>
                    {count > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close tasks panel"
          className="p-1 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 transition-colors"
        >
          <X size={13} />
        </button>
      </div>

      {/* Add Task Box */}
      <div className="p-3 border-b border-slate-100 dark:border-white/5 shrink-0 space-y-2">
        <form onSubmit={handleAddTask} className="flex items-center gap-1.5">
          <div className="flex-1 relative flex items-center">
            <input
              ref={addInputRef}
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={`Add a task to ${currentList.name}...`}
              aria-label="New task title"
              className="w-full h-9 pl-3 pr-14 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-xs text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF5201]"
            />
            {voiceSupported && (
              <button
                type="button"
                onClick={handleVoiceAdd}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setVoiceLang((l) => (l === 'en-IN' ? 'ta-IN' : 'en-IN'));
                }}
                aria-label={`Voice add (${voiceLang === 'en-IN' ? 'English' : 'Tamil'})`}
                title={`Voice add (${voiceLang === 'en-IN' ? 'EN' : 'TA'} — right-click to switch)`}
                className={`absolute right-7 p-1 rounded-md transition-colors ${
                  isListening
                    ? 'text-rose-500 animate-pulse'
                    : 'text-slate-400 hover:text-[#FF5201]'
                }`}
              >
                {isListening ? <MicOff size={13} /> : <Mic size={13} />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddDatePicker((v) => !v)}
              aria-label="Set due date"
              title="Set due date"
              className={`absolute right-2 p-1 rounded-md transition-colors ${
                newDueDate
                  ? 'text-[#FF5201]'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
            >
              <CalendarIcon size={13} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            aria-label="Checklist templates"
            title="Checklist templates"
            className={`h-9 w-9 rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
              showTemplates
                ? 'bg-[#0A3161] text-white border-[#0A3161]'
                : 'bg-slate-50 dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-white/10 hover:border-[#0A3161]'
            }`}
          >
            <LayoutTemplate size={14} />
          </button>
          <button
            type="submit"
            aria-label="Add task"
            className="h-9 px-3 rounded-xl bg-[#FF5201] hover:bg-[#e04800] text-white text-xs font-semibold flex items-center gap-1 transition-colors shrink-0"
          >
            <Plus size={14} />
            <span>Add</span>
          </button>
        </form>

        {/* Smart Nudge Banner */}
        {urgentNudge && (
          <div className="px-2.5 py-2 rounded-xl bg-[#FF5201]/10 border border-[#FF5201]/25 flex items-center gap-2 text-[11px] text-[#0A3161] dark:text-orange-200">
            <AlertTriangle size={13} className="text-[#FF5201] shrink-0" />
            <span className="flex-1 font-medium truncate">{urgentNudge.text}</span>
          </div>
        )}

        {/* Checklist Templates */}
        {showTemplates && (
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 flex flex-wrap gap-1.5">
            {CHECKLIST_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyChecklistTemplate(tpl.id)}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-[11px] font-medium text-[#0A3161] dark:text-slate-200 hover:border-[#FF5201] hover:text-[#FF5201] transition-colors"
              >
                + {tpl.label}
              </button>
            ))}
          </div>
        )}

        {showAddDatePicker && (
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 space-y-2 text-[11px]">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setNewDueDate(getTodayStr())}
                className={`px-2 py-1 rounded-lg font-medium transition-colors ${
                  newDueDate === getTodayStr()
                    ? 'bg-[#0A3161] text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setNewDueDate(getOffsetDateStr(1))}
                className={`px-2 py-1 rounded-lg font-medium transition-colors ${
                  newDueDate === getOffsetDateStr(1)
                    ? 'bg-[#0A3161] text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                }`}
              >
                Tomorrow
              </button>
              <button
                type="button"
                onClick={() => setNewDueDate(getOffsetDateStr(3))}
                className={`px-2 py-1 rounded-lg font-medium transition-colors ${
                  newDueDate === getOffsetDateStr(3)
                    ? 'bg-[#0A3161] text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                }`}
              >
                +3 Days
              </button>
              {newDueDate && (
                <button
                  type="button"
                  onClick={() => {
                    setNewDueDate('');
                    setNewDueTime('');
                  }}
                  className="px-2 py-1 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-medium"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Time:</span>
              {['09:00', '14:00', '18:00'].map((tm) => (
                <button
                  key={tm}
                  type="button"
                  onClick={() => {
                    if (!newDueDate) setNewDueDate(getTodayStr());
                    setNewDueTime(newDueTime === tm ? '' : tm);
                  }}
                  className={`px-2 py-0.5 rounded-md font-medium ${
                    newDueTime === tm
                      ? 'bg-[#FF5201] text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                  }`}
                >
                  {tm}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Search & Sort Bar */}
      <div className="px-3 py-2 border-b border-slate-100 dark:border-white/5 flex items-center gap-2 shrink-0">
        <div className="relative flex-1">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks"
            className="w-full h-7 pl-7 pr-6 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-[11px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-[#0A3161]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={11} />
            </button>
          )}
        </div>
        <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg text-[10px] shrink-0">
          {(['starred', 'date', 'manual'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setSortBy(mode)}
              className={`px-1.5 py-0.5 rounded-md font-medium capitalize transition-colors ${
                sortBy === mode
                  ? 'bg-white dark:bg-slate-800 text-[#0A3161] dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              {mode === 'date' ? 'Date' : mode}
            </button>
          ))}
        </div>
      </div>

      {/* Main Scrollable List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar text-left">
        {listTasks.length === 0 ? (
          <div className="py-10 px-3 flex flex-col items-center text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#FF5201]/10 text-[#FF5201] flex items-center justify-center">
              <Sparkles size={22} />
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 max-w-[220px] leading-relaxed">
              No tasks yet. Add reminders for your bookings
            </p>
            <div className="flex flex-wrap justify-center gap-1.5 pt-1">
              {SUGGESTION_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setNewTitle(chip);
                    addInputRef.current?.focus();
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-[#0A3161] dark:text-slate-200 hover:bg-[#FF5201]/10 hover:text-[#FF5201] transition-colors"
                >
                  + {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Active Tasks */}
            <div className="space-y-1">
              {activeTasks.map((task) => {
                const isCompleting = !!completingIds[task.id];
                const dueChip = formatDueChip(task.dueAt);
                const isExpanded = !!expandedTaskIds[task.id];
                const subtasks = task.subtasks || [];
                const doneSubtasks = subtasks.filter((s) => s.done).length;
                const hasDetails = Boolean(task.notes?.trim()) || subtasks.length > 0;

                return (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={() => setDraggedId(task.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverId !== task.id) setDragOverId(task.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === task.id) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnTask(task.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={`group rounded-xl px-2.5 py-2 transition-all duration-250 ${
                      isCompleting
                        ? 'opacity-40 translate-y-1'
                        : dragOverId === task.id && draggedId !== task.id
                        ? 'bg-[#FF5201]/10 border border-dashed border-[#FF5201]'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className="mt-1 text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 cursor-grab active:cursor-grabbing shrink-0"
                        title="Drag to reorder"
                      >
                        <GripVertical size={12} />
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleDone(task)}
                        aria-label={`Mark "${task.title}" as completed`}
                        className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-200 ${
                          isCompleting
                            ? 'bg-[#FF5201] border-[#FF5201] scale-110 text-white'
                            : 'border-[#FF5201]/70 hover:border-[#FF5201] hover:bg-[#FF5201]/10'
                        }`}
                      >
                        {isCompleting && <Check size={10} strokeWidth={3} />}
                      </button>

                      <div className="flex-1 min-w-0">
                        {editingId === task.id ? (
                          <input
                            type="text"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveInlineEdit();
                              if (e.key === 'Escape') cancelInlineEdit();
                            }}
                            onBlur={saveInlineEdit}
                            aria-label="Edit task title"
                            className="w-full px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-[#FF5201] text-xs font-medium text-slate-800 dark:text-white focus:outline-none"
                          />
                        ) : (
                          <div
                            onDoubleClick={() => startInlineEdit(task)}
                            title="Double-click to edit"
                            className={`text-xs font-medium text-slate-800 dark:text-slate-200 break-words cursor-text ${
                              isCompleting ? 'line-through' : ''
                            }`}
                          >
                            {task.title}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          {dueChip && (
                            <button
                              type="button"
                              onClick={() => setEditingDateId(editingDateId === task.id ? null : task.id)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                dueChip.isOverdue
                                  ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/50'
                                  : 'bg-slate-100 dark:bg-slate-800 text-[#0A3161] dark:text-slate-300'
                              }`}
                            >
                              <CalendarIcon size={9} />
                              <span>{dueChip.label}</span>
                            </button>
                          )}

                          {subtasks.length > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleExpand(task.id)}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                            >
                              <ListChecks size={9} />
                              <span>{doneSubtasks}/{subtasks.length}</span>
                            </button>
                          )}

                          {Boolean(task.notes?.trim()) && (
                            <button
                              type="button"
                              onClick={() => toggleExpand(task.id)}
                              aria-label="View task notes"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500"
                            >
                              <FileText size={9} />
                            </button>
                          )}

                          {task.repeat && task.repeat !== 'none' && (
                            <span
                              title={`Repeats ${task.repeat}`}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-[#0A3161]/10 dark:bg-[#0A3161]/30 text-[#0A3161] dark:text-blue-300"
                            >
                              <Repeat size={9} />
                              <span className="capitalize">{task.repeat}</span>
                            </span>
                          )}

                          {task.bookingId && (() => {
                            const linked = bookings.find((b) => b.id === task.bookingId || b.ref === task.bookingId);
                            const refLabel = linked?.ref || task.bookingId;
                            return (
                              <button
                                type="button"
                                onClick={() => router.push(`/booking?ref=${encodeURIComponent(refLabel)}`)}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#FF5201]/10 text-[#FF5201] hover:bg-[#FF5201]/20 transition-colors"
                              >
                                <span>{refLabel}</span>
                                <ExternalLink size={9} />
                              </button>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Row Actions */}
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleReminder(task)}
                          aria-label={task.reminderEnabled ? 'Disable reminder' : 'Enable reminder'}
                          className={`p-1 rounded-md transition-opacity ${
                            task.reminderEnabled
                              ? 'text-[#FF5201] opacity-100'
                              : 'text-slate-400 hover:text-[#FF5201] opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <Bell size={12} fill={task.reminderEnabled ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleExpand(task.id)}
                          aria-label="Toggle notes and subtasks"
                          className={`p-1 rounded-md transition-opacity ${
                            isExpanded || hasDetails
                              ? 'text-[#0A3161] dark:text-blue-300 opacity-100'
                              : 'text-slate-400 hover:text-[#0A3161] opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <ListChecks size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStar(task)}
                          aria-label={task.starred ? 'Unstar task' : 'Star task'}
                          className={`p-1 rounded-md transition-opacity ${
                            task.starred
                              ? 'text-[#FF5201] opacity-100'
                              : 'text-slate-300 hover:text-[#FF5201] opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <Star size={12} fill={task.starred ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDateId(editingDateId === task.id ? null : task.id)}
                          aria-label="Set task due date"
                          className="p-1 rounded-md text-slate-400 hover:text-[#0A3161] dark:hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <CalendarIcon size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => startInlineEdit(task)}
                          aria-label="Edit task"
                          className="p-1 rounded-md text-slate-400 hover:text-[#0A3161] dark:hover:text-white opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task)}
                          aria-label="Delete task"
                          className="p-1 rounded-md text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>

                    {/* Inline Due Date Quick-Picker */}
                    {editingDateId === task.id && (
                      <div className="mt-2 ml-6 p-2 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10 flex flex-wrap gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateTask(task.id, { dueAt: toDueAtIso(getTodayStr(), parseDueAt(task.dueAt).dueTime) });
                            setEditingDateId(null);
                          }}
                          className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[#0A3161] hover:text-white"
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateTask(task.id, { dueAt: toDueAtIso(getOffsetDateStr(1), parseDueAt(task.dueAt).dueTime) });
                            setEditingDateId(null);
                          }}
                          className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[#0A3161] hover:text-white"
                        >
                          Tomorrow
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateTask(task.id, { dueAt: toDueAtIso(getOffsetDateStr(3), parseDueAt(task.dueAt).dueTime) });
                            setEditingDateId(null);
                          }}
                          className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-[#0A3161] hover:text-white"
                        >
                          +3 Days
                        </button>
                        {task.dueAt && (
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateTask(task.id, { dueAt: null });
                              setEditingDateId(null);
                            }}
                            className="px-2 py-0.5 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            Remove
                          </button>
                        )}
                        <div className="w-full pt-1 mt-1 border-t border-slate-200 dark:border-white/10 flex items-center gap-1 flex-wrap">
                          <span className="text-slate-400 mr-0.5">Repeat:</span>
                          {(['none', 'daily', 'weekly', 'monthly'] as const).map((rep) => (
                            <button
                              key={rep}
                              type="button"
                              onClick={() => {
                                onUpdateTask(task.id, { repeat: rep });
                                setEditingDateId(null);
                              }}
                              className={`px-1.5 py-0.5 rounded capitalize ${
                                (task.repeat || 'none') === rep
                                  ? 'bg-[#FF5201] text-white'
                                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {rep}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Expanded Notes & Subtasks */}
                    {isExpanded && (
                      <div className="mt-2 ml-6 pl-2.5 border-l-2 border-slate-200 dark:border-slate-700 space-y-2">
                        <textarea
                          value={task.notes || ''}
                          onChange={(e) => onUpdateTask(task.id, { notes: e.target.value })}
                          placeholder="Add notes..."
                          rows={2}
                          aria-label="Task notes"
                          className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-[11px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-[#0A3161] resize-none"
                        />

                        {/* Subtasks Checklist */}
                        <div className="space-y-1">
                          {subtasks.map((sub) => (
                            <div key={sub.id} className="flex items-center gap-2 group/sub">
                              <button
                                type="button"
                                onClick={() => handleToggleSubtask(task, sub.id)}
                                aria-label={`Toggle subtask ${sub.title}`}
                                className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                                  sub.done
                                    ? 'bg-[#FF5201] border-[#FF5201] text-white'
                                    : 'border-slate-300 dark:border-slate-600 hover:border-[#FF5201]'
                                }`}
                              >
                                {sub.done && <Check size={9} strokeWidth={3} />}
                              </button>
                              <span
                                className={`flex-1 text-[11px] truncate ${
                                  sub.done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                {sub.title}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteSubtask(task, sub.id)}
                                aria-label="Delete subtask"
                                className="text-slate-400 hover:text-rose-500 opacity-0 group-hover/sub:opacity-100"
                              >
                                <X size={11} />
                              </button>
                            </div>
                          ))}

                          <div className="flex items-center gap-1 pt-0.5">
                            <input
                              type="text"
                              value={subtaskDrafts[task.id] || ''}
                              onChange={(e) =>
                                setSubtaskDrafts((prev) => ({ ...prev, [task.id]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddSubtask(task);
                                }
                              }}
                              placeholder="Add subtask..."
                              aria-label="New subtask title"
                              className="flex-1 h-7 px-2 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-[11px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-[#FF5201]"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddSubtask(task)}
                              aria-label="Add subtask"
                              className="h-7 px-2 rounded-md bg-[#0A3161] text-white text-[10px] font-semibold hover:bg-[#08264d]"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Collapsible Completed Section */}
            {completedTasks.length > 0 && (
              <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-1">
                <div className="flex items-center justify-between px-1">
                  <button
                    type="button"
                    onClick={() => setShowCompleted((v) => !v)}
                    aria-label="Toggle completed tasks"
                    className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    {showCompleted ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    <span>Completed ({completedTasks.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onClearCompleted(activeListId)}
                    aria-label="Clear completed tasks"
                    className="text-[11px] font-medium text-slate-400 hover:text-rose-500 transition-colors"
                  >
                    Clear completed
                  </button>
                </div>

                {showCompleted &&
                  completedTasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 group transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleDone(task)}
                        aria-label={`Mark "${task.title}" as incomplete`}
                        className="w-4 h-4 rounded-full bg-[#FF5201] text-white flex items-center justify-center shrink-0"
                      >
                        <Check size={10} strokeWidth={3} />
                      </button>
                      <span className="flex-1 text-xs text-slate-400 line-through truncate">
                        {task.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(task)}
                        aria-label="Delete completed task"
                        className="p-1 rounded-md text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Delete Undo Toast (5 seconds) */}
      {deletedToast && (
        <div className="absolute bottom-3 left-3 right-3 px-3 py-2 rounded-xl bg-[#0A3161] text-white text-xs font-medium flex items-center justify-between shadow-lg">
          <span>Task deleted</span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="inline-flex items-center gap-1 text-[#FF5201] font-semibold hover:underline"
          >
            <RotateCcw size={12} />
            <span>Undo</span>
          </button>
        </div>
      )}
    </div>
  );
}
