import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  clampTaskTarget,
  type PlannerAutoSource,
  type PlannerTask,
} from '@/lib/planner/week';

export interface PlannerTaskPatch {
  title?: string;
  target?: number;
  unit?: string;
}

interface PlannerStoreState {
  tasks: PlannerTask[];
  /** 删除台账：id → 删除时间。多端合并时靠它避免已删的任务复活 */
  deletedTaskIds: Record<string, number>;
  addTask: (input: {
    weekStart: string;
    dateKey: string;
    title: string;
    target: number;
    unit: string;
    autoSource?: PlannerAutoSource | null;
  }) => void;
  updateTask: (id: string, patch: PlannerTaskPatch) => void;
  toggleTask: (id: string) => void;
  bumpTask: (id: string, delta: number) => void;
  removeTask: (id: string) => void;
  importSyncedState: (input: {
    tasks: PlannerTask[];
    deletedTaskIds?: Record<string, number>;
  }) => void;
}

export const usePlannerStore = create<PlannerStoreState>()(
  persist(
    (set) => ({
      tasks: [],
      deletedTaskIds: {},

      addTask: ({ weekStart, dateKey, title, target, unit, autoSource = null }) => {
        const trimmed = title.trim();
        if (!trimmed || !weekStart || !dateKey) return;
        set((state) => {
          // 同一周同一种自动来源只能有一条任务，否则同一批题会被算两遍
          const sourceTaken =
            autoSource !== null &&
            state.tasks.some((task) => task.weekStart === weekStart && task.autoSource === autoSource);
          const now = Date.now();
          const task: PlannerTask = {
            id: crypto.randomUUID(),
            weekStart,
            dateKey,
            title: trimmed,
            target: clampTaskTarget(target),
            unit: unit || '项',
            manualDone: 0,
            checked: false,
            autoSource: sourceTaken ? null : autoSource,
            createdAt: now,
            updatedAt: now,
          };
          return { tasks: [...state.tasks, task] };
        });
      },

      updateTask: (id, patch) =>
        set((state) => ({
          tasks: state.tasks.map((task) => {
            if (task.id !== id) return task;

            const title = patch.title === undefined ? task.title : patch.title.trim();
            if (!title) return task;

            const target = patch.target === undefined ? task.target : clampTaskTarget(patch.target);
            const unit = patch.unit === undefined || !patch.unit.trim() ? task.unit : patch.unit.trim();

            return {
              ...task,
              title,
              target,
              unit,
              // 计划量调小以后，手动完成量不能超过新计划量
              manualDone: Math.min(task.manualDone, target),
              // 同一毫秒内创建 + 修改时，保证 updatedAt 严格晚于 createdAt（否则同步 diff 会漏掉这次更新）
              updatedAt: Math.max(Date.now(), task.createdAt + 1),
            };
          }),
        })),

      toggleTask: (id) =>
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === id ? { ...task, checked: !task.checked, updatedAt: Date.now() } : task
          ),
        })),

      bumpTask: (id, delta) =>
        set((state) => ({
          tasks: state.tasks.map((task) => {
            if (task.id !== id) return task;
            const next = Math.min(task.target, Math.max(0, task.manualDone + delta));
            return {
              ...task,
              manualDone: next,
              // 手动推满就顺手勾上，省一次点击
              checked: next >= task.target ? true : task.checked,
              updatedAt: Date.now(),
            };
          }),
        })),

      removeTask: (id) =>
        set((state) => ({
          tasks: state.tasks.filter((task) => task.id !== id),
          deletedTaskIds: { ...state.deletedTaskIds, [id]: Date.now() },
        })),

      importSyncedState: ({ tasks, deletedTaskIds = {} }) =>
        set({ tasks, deletedTaskIds }),
    }),
    {
      name: 'planner-storage',
      // 只存计划本身，完成量每次从作答/投递记录重算——存了反而会和真实记录对不上
      partialize: (state) => ({ tasks: state.tasks, deletedTaskIds: state.deletedTaskIds }),
      // 老版本的本地存储没有删除台账，合并时补上默认值
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<PlannerStoreState>;
        return {
          ...current,
          ...saved,
          tasks: saved.tasks ?? current.tasks,
          deletedTaskIds: saved.deletedTaskIds ?? {},
        };
      },
    }
  )
);
