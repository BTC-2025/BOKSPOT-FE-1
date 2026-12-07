'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const USE_TASKS_API = process.env.NEXT_PUBLIC_TASKS_API === 'true';

export interface SubtaskItem {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskRecord {
  id: string;
  title: string;
  notes?: string | null;
  subtasks?: SubtaskItem[];
  dueAt?: string | null;
  starred: boolean;
  completed: boolean;
  completedAt?: string | null;
  repeat: string;
  reminderEnabled?: boolean;
  remindedAt?: string | null;
  position: number;
  listId?: string | null;
  bookingId?: string | null;
  source: 'manual' | 'auto';
  autoKey?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskListRecord {
  id: string;
  name: string;
  position: number;
}

export const DEFAULT_TASK_LISTS: TaskListRecord[] = [
  { id: 'my-tasks', name: 'My Tasks', position: 0 },
  { id: 'bookings', name: 'Bookings', position: 1 },
  { id: 'personal', name: 'Personal', position: 2 },
];

interface TasksStoreState {
  tasksByOwner: Record<string, TaskRecord[]>;
  listsByOwner: Record<string, TaskListRecord[]>;
  activeListByOwner: Record<string, string>;
  getLists: (ownerKey: string) => TaskListRecord[];
  getActiveListId: (ownerKey: string) => string;
  setActiveListId: (ownerKey: string, listId: string) => void;
  getTasks: (ownerKey: string) => TaskRecord[];
  addTask: (ownerKey: string, task: TaskRecord) => void;
  updateTask: (ownerKey: string, id: string, patch: Partial<TaskRecord>) => void;
  deleteTask: (ownerKey: string, id: string) => void;
  reorderTasks: (ownerKey: string, orderedIds: string[]) => void;
  clearCompleted: (ownerKey: string, listId?: string) => void;
}

export const useTasksStore = create<TasksStoreState>()(
  persist(
    (set, get) => ({
      tasksByOwner: {},
      listsByOwner: {},
      activeListByOwner: {},

      getLists: (ownerKey) => {
        return get().listsByOwner[ownerKey] || DEFAULT_TASK_LISTS;
      },

      getActiveListId: (ownerKey) => {
        return get().activeListByOwner[ownerKey] || 'my-tasks';
      },

      setActiveListId: (ownerKey, listId) =>
        set((state) => ({
          activeListByOwner: { ...state.activeListByOwner, [ownerKey]: listId },
        })),

      getTasks: (ownerKey) => {
        return get().tasksByOwner[ownerKey] || [];
      },

      addTask: (ownerKey, task) =>
        set((state) => {
          const prev = state.tasksByOwner[ownerKey] || [];
          return {
            tasksByOwner: {
              ...state.tasksByOwner,
              [ownerKey]: [task, ...prev],
            },
          };
        }),

      updateTask: (ownerKey, id, patch) =>
        set((state) => {
          const prev = state.tasksByOwner[ownerKey] || [];
          return {
            tasksByOwner: {
              ...state.tasksByOwner,
              [ownerKey]: prev.map((t) =>
                t.id === id
                  ? {
                      ...t,
                      ...patch,
                      updatedAt: new Date().toISOString(),
                    }
                  : t
              ),
            },
          };
        }),

      deleteTask: (ownerKey, id) =>
        set((state) => {
          const prev = state.tasksByOwner[ownerKey] || [];
          return {
            tasksByOwner: {
              ...state.tasksByOwner,
              [ownerKey]: prev.filter((t) => t.id !== id),
            },
          };
        }),

      reorderTasks: (ownerKey, orderedIds) =>
        set((state) => {
          const prev = state.tasksByOwner[ownerKey] || [];
          const posMap = new Map(orderedIds.map((id, idx) => [id, idx]));
          return {
            tasksByOwner: {
              ...state.tasksByOwner,
              [ownerKey]: prev.map((t) =>
                posMap.has(t.id) ? { ...t, position: posMap.get(t.id)! } : t
              ),
            },
          };
        }),

      clearCompleted: (ownerKey, listId) =>
        set((state) => {
          const prev = state.tasksByOwner[ownerKey] || [];
          return {
            tasksByOwner: {
              ...state.tasksByOwner,
              [ownerKey]: prev.filter((t) => {
                if (!t.completed) return true;
                if (listId && (t.listId || 'my-tasks') !== listId) return true;
                return false;
              }),
            },
          };
        }),
    }),
    {
      name: 'bokspot-customer-tasks-v1',
    }
  )
);

