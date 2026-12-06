import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ApplicationStatus,
  CampusJobData,
  CustomCompany,
  CustomJobInput,
  JobProgress,
  RejectReason,
  StageDetail,
} from '@/types/campus-job';
import {
  localBuiltinCampusJobs,
  buildJobId,
  getTierFromMatch,
  isRejectReason,
  isStageDetailStatus,
  normalizeApplicationStatus,
  normalizeRejectReason,
} from '@/data/campus-jobs';
import {
  deriveCurrentStatus,
  deriveCurrentRejectReason,
  createStatusEntry,
  isSameCalendarDay,
} from '@/utils/campus-job-status';
import type { CampusJobSyncPayload } from '@/lib/supabase/campus-job-sync';
import { ensureCustomCompaniesForJobs, pruneCompaniesWithoutJobs } from '@/utils/campus-job-filters';

interface CampusJobState {
  catalogJobs: CampusJobData[];
  catalogSource: 'local' | 'remote';
  catalogLoading: boolean;
  customCompanies: CustomCompany[];
  customJobs: CampusJobData[];
  hiddenJobIds: string[];
  jobProgress: Record<string, JobProgress>;
  lastSelectedJobId: string | null;
  /** 已建立基线的目录岗位 id；首次加载只建基线、不提醒 */
  knownJobIds: string[];
  /** 本次尚未查看的新增目录岗位 id */
  newJobIds: string[];

  getAllJobs: () => CampusJobData[];
  getJobById: (jobId: string) => CampusJobData | undefined;
  getProgress: (jobId: string) => JobProgress | undefined;
  getTrackedJobs: () => CampusJobData[];

  addCustomCompany: (name: string, color: string) => void;
  removeCustomCompany: (companyId: string) => void;
  updateCustomCompany: (companyId: string, name: string, color: string) => void;
  renameCustomCompany: (companyId: string, newName: string) => void;

  addCustomJob: (input: CustomJobInput) => string;
  removeJob: (jobId: string) => void;

  setJobStatus: (
    jobId: string,
    status: ApplicationStatus,
    note?: string,
    rejectReason?: RejectReason
  ) => void;
  setStageDetail: (jobId: string, status: ApplicationStatus, detail: StageDetail) => void;
  clearJobStatus: (jobId: string) => void;
  setLastSelectedJobId: (jobId: string | null) => void;
  setCatalogJobs: (jobs: CampusJobData[], source: 'local' | 'remote') => void;
  setCatalogLoading: (loading: boolean) => void;
  markNewJobsSeen: () => void;
  getNewJobs: () => CampusJobData[];
  getSyncPayload: () => CampusJobSyncPayload;
  importSyncedState: (payload: CampusJobSyncPayload) => void;
}

function normalizeStatus(status: string): ApplicationStatus {
  return normalizeApplicationStatus(status);
}

function normalizeStageDetails(
  raw: JobProgress['stageDetails']
): JobProgress['stageDetails'] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;

  const next: NonNullable<JobProgress['stageDetails']> = {};
  for (const [key, value] of Object.entries(raw)) {
    const status = normalizeStatus(key);
    if (!isStageDetailStatus(status) || !value || typeof value !== 'object') continue;
    const link = typeof value.link === 'string' ? value.link.trim() : '';
    const scheduledAt =
      typeof value.scheduledAt === 'string' ? value.scheduledAt.trim() : '';
    const completed = value.completed === true;
    if (!link && !scheduledAt && !completed) continue;
    next[status] = {
      ...(link ? { link } : {}),
      ...(scheduledAt ? { scheduledAt } : {}),
      ...(completed ? { completed: true } : {}),
    };
  }

  return Object.keys(next).length > 0 ? next : undefined;
}

function normalizeJobProgress(progress: JobProgress): JobProgress {
  const statusHistory = progress.statusHistory.map((entry) => ({
    ...entry,
    id: entry.id ?? crypto.randomUUID(),
    status: normalizeStatus(entry.status),
    rejectReason:
      entry.status === 'rejected' || normalizeStatus(entry.status) === 'rejected'
        ? normalizeRejectReason(entry.rejectReason)
        : undefined,
  }));
  const status = normalizeStatus(progress.status);
  const rejectReason =
    status === 'rejected'
      ? (normalizeRejectReason(progress.rejectReason) ??
          deriveCurrentRejectReason(statusHistory))
      : undefined;

  return {
    ...progress,
    status,
    statusHistory,
    rejectReason,
    stageDetails: normalizeStageDetails(progress.stageDetails),
  };
}

function buildCustomJob(input: CustomJobInput): CampusJobData {
  const category = input.job_category ?? 'other';
  const confidence = input.confidence ?? 0.5;
  const qualified = input.qualified ?? true;

  return {
    id: buildJobId(input.company, input.position, input.location),
    source: 'custom',
    basic: {
      company: input.company,
      position: input.position,
      location: input.location,
    },
    details: {
      job_url: input.job_url ?? null,
      company_logo: null,
      salaryMin: null,
      salaryMax: null,
    },
    extended: {
      graduation_year: '2027',
      recruitment_batch: 'custom',
      employment_type: '校招',
      job_category: category,
      jd_responsibilities: input.jd_responsibilities ?? [],
      jd_requirements: input.jd_requirements ?? [],
      jd_summary: input.jd_summary ?? '',
      requirements_summary: input.requirements_summary ?? '',
      tech_stack: input.tech_stack ?? [],
      education: input.education ?? '',
      major: input.major ?? '',
    },
    match: {
      qualified,
      category,
      batch_type: 'custom',
      confidence,
      reason: input.reason ?? '手动添加',
    },
    tier: getTierFromMatch(qualified, confidence),
  };
}

function getVisibleJobs(
  catalogJobs: CampusJobData[],
  customJobs: CampusJobData[],
  hiddenJobIds: string[]
): CampusJobData[] {
  const hidden = new Set(hiddenJobIds);
  return [...catalogJobs, ...customJobs].filter((job) => !hidden.has(job.id));
}

export const useCampusJobStore = create<CampusJobState>()(
  persist(
    (set, get) => ({
      catalogJobs: localBuiltinCampusJobs,
      catalogSource: 'local',
      catalogLoading: false,
      customCompanies: [],
      customJobs: [],
      hiddenJobIds: [],
      jobProgress: {},
      lastSelectedJobId: null,
      knownJobIds: [],
      newJobIds: [],

      getAllJobs: () =>
        getVisibleJobs(get().catalogJobs, get().customJobs, get().hiddenJobIds),

      getJobById: (jobId) => get().getAllJobs().find((j) => j.id === jobId),

      getProgress: (jobId) => {
        const progress = get().jobProgress[jobId];
        return progress ? normalizeJobProgress(progress) : undefined;
      },

      getTrackedJobs: () => {
        const progressMap = get().jobProgress;
        return get()
          .getAllJobs()
          .filter((j) => {
            const p = progressMap[j.id];
            return p && normalizeJobProgress(p).statusHistory.length > 0;
          });
      },

      addCustomCompany: (name, color) => {
        set((state) => ({
          customCompanies: [
            ...state.customCompanies,
            { id: crypto.randomUUID(), name, color },
          ],
        }));
      },

      removeCustomCompany: (companyId) => {
        set((state) => ({
          customCompanies: state.customCompanies.filter((c) => c.id !== companyId),
        }));
      },

      updateCustomCompany: (companyId, name, color) => {
        set((state) => ({
          customCompanies: state.customCompanies.map((c) =>
            c.id === companyId ? { ...c, name, color } : c
          ),
        }));
      },

      renameCustomCompany: (companyId, newName) => {
        const trimmed = newName.trim();
        if (!trimmed) return;

        set((state) => {
          const source = state.customCompanies.find((c) => c.id === companyId);
          if (!source || source.name === trimmed) return state;

          const oldName = source.name;
          const targetExists = state.customCompanies.some(
            (c) => c.name === trimmed && c.id !== companyId
          );

          const idChanges = new Map<string, string>();
          let customJobs = state.customJobs.map((job) => {
            if (job.basic.company !== oldName) return job;

            let nextId = buildJobId(trimmed, job.basic.position, job.basic.location);
            const conflict = state.customJobs.some(
              (other) => other.id === nextId && other.id !== job.id
            );
            if (conflict) {
              nextId = buildJobId(
                trimmed,
                job.basic.position,
                job.basic.location,
                job.id.slice(-8)
              );
            }

            if (nextId !== job.id) {
              idChanges.set(job.id, nextId);
            }

            return {
              ...job,
              id: nextId,
              basic: { ...job.basic, company: trimmed },
            };
          });

          const usedIds = new Set<string>();
          customJobs = customJobs.map((job) => {
            if (usedIds.has(job.id)) {
              const disambiguatedId = buildJobId(
                job.basic.company,
                job.basic.position,
                job.basic.location,
                crypto.randomUUID().slice(0, 8)
              );
              idChanges.set(job.id, disambiguatedId);
              return { ...job, id: disambiguatedId };
            }
            usedIds.add(job.id);
            return job;
          });

          const jobProgress = { ...state.jobProgress };
          for (const [oldId, newId] of idChanges) {
            if (jobProgress[oldId]) {
              jobProgress[newId] = { ...jobProgress[oldId], jobId: newId };
              delete jobProgress[oldId];
            }
          }

          let customCompanies = targetExists
            ? state.customCompanies.filter((c) => c.id !== companyId)
            : state.customCompanies.map((c) =>
                c.id === companyId ? { ...c, name: trimmed } : c
              );

          customCompanies = ensureCustomCompaniesForJobs(customCompanies, customJobs);

          return { customJobs, jobProgress, customCompanies };
        });
      },

      addCustomJob: (input) => {
        const job = buildCustomJob(input);
        set((state) => {
          const customJobs = [...state.customJobs.filter((j) => j.id !== job.id), job];
          return {
            customJobs,
            customCompanies: ensureCustomCompaniesForJobs(state.customCompanies, customJobs),
          };
        });
        return job.id;
      },

      removeJob: (jobId) => {
        set((state) => {
          const allJobs = [...state.catalogJobs, ...state.customJobs];
          const target = allJobs.find((j) => j.id === jobId);
          if (!target) return state;

          const { [jobId]: _removed, ...restProgress } = state.jobProgress;
          const hiddenSet = new Set(state.hiddenJobIds);
          const customJobs =
            target.source === 'custom'
              ? state.customJobs.filter((j) => j.id !== jobId)
              : state.customJobs;
          if (target.source !== 'custom') {
            hiddenSet.add(jobId);
          }

          const hiddenJobIds = [...hiddenSet];
          const visibleJobs = getVisibleJobs(state.catalogJobs, customJobs, hiddenJobIds);
          const customCompanies = pruneCompaniesWithoutJobs(
            state.customCompanies,
            visibleJobs,
            target.basic.company
          );

          return {
            customJobs,
            hiddenJobIds,
            customCompanies,
            jobProgress: restProgress,
            lastSelectedJobId:
              state.lastSelectedJobId === jobId ? null : state.lastSelectedJobId,
          };
        });
      },

      setJobStatus: (jobId, status, note, rejectReason) => {
        const now = new Date().toISOString();
        const normalizedReason =
          status === 'rejected' && isRejectReason(rejectReason) ? rejectReason : undefined;

        set((state) => {
          const existing = state.jobProgress[jobId];
          const history = existing?.statusHistory ?? [];
          const currentStatus = deriveCurrentStatus(history);
          const currentReason = deriveCurrentRejectReason(history);

          // 再次点击相同状态（含相同终止原因）：撤销当天最近一次记录
          const sameRejected =
            status === 'rejected' &&
            currentStatus === 'rejected' &&
            currentReason === normalizedReason;
          const sameNonRejected = status !== 'rejected' && currentStatus === status;

          if (sameRejected || sameNonRejected) {
            const last = history[history.length - 1];
            if (last?.status === status && isSameCalendarDay(last.at, now)) {
              const newHistory = history.slice(0, -1);
              if (newHistory.length === 0) {
                const { [jobId]: _removed, ...restProgress } = state.jobProgress;
                return { jobProgress: restProgress };
              }
              const nextStatus = deriveCurrentStatus(newHistory)!;
              return {
                jobProgress: {
                  ...state.jobProgress,
                  [jobId]: {
                    jobId,
                    status: nextStatus,
                    statusHistory: newHistory,
                    updatedAt: now,
                    rejectReason: deriveCurrentRejectReason(newHistory),
                    stageDetails: existing?.stageDetails,
                  },
                },
              };
            }
            // 已是该状态且非当天误触：不重复保存
            return state;
          }

          const entry = createStatusEntry(
            status,
            now,
            note?.trim() || undefined,
            normalizedReason
          );
          const statusHistory = [...history, entry];

          return {
            jobProgress: {
              ...state.jobProgress,
              [jobId]: {
                jobId,
                status,
                statusHistory,
                updatedAt: now,
                rejectReason: status === 'rejected' ? normalizedReason : undefined,
                stageDetails: existing?.stageDetails,
              },
            },
          };
        });
      },

      setStageDetail: (jobId, status, detail) => {
        if (!isStageDetailStatus(status)) return;

        const link = detail.link?.trim() || undefined;
        const scheduledAt = detail.scheduledAt?.trim() || undefined;
        const completed = detail.completed === true;
        const now = new Date().toISOString();

        set((state) => {
          const existing = state.jobProgress[jobId];
          if (!existing) return state;

          const stageDetails = { ...(existing.stageDetails ?? {}) };
          if (!link && !scheduledAt && !completed) {
            delete stageDetails[status];
          } else {
            stageDetails[status] = {
              ...(link ? { link } : {}),
              ...(scheduledAt ? { scheduledAt } : {}),
              ...(completed ? { completed: true } : {}),
            };
          }

          const normalized = normalizeStageDetails(stageDetails);

          return {
            jobProgress: {
              ...state.jobProgress,
              [jobId]: {
                ...existing,
                updatedAt: now,
                stageDetails: normalized,
              },
            },
          };
        });
      },

      clearJobStatus: (jobId) => {
        set((state) => {
          const { [jobId]: _removed, ...restProgress } = state.jobProgress;
          return {
            jobProgress: restProgress,
            lastSelectedJobId:
              state.lastSelectedJobId === jobId ? null : state.lastSelectedJobId,
          };
        });
      },

      setLastSelectedJobId: (jobId) => set({ lastSelectedJobId: jobId }),

      setCatalogJobs: (jobs, source) => {
        if (jobs.length === 0) return;
        const state = get();
        const currentIds = jobs.map((j) => j.id);
        const known = new Set(state.knownJobIds);

        let nextKnown: string[];
        let nextNew: string[];

        if (known.size === 0) {
          // 首次建立基线：已有岗位不计入新增，避免升级后批量红点
          nextKnown = currentIds;
          nextNew = [];
        } else {
          const freshIds = currentIds.filter((id) => !known.has(id));
          nextNew = [...new Set([...state.newJobIds, ...freshIds])].filter((id) =>
            currentIds.includes(id)
          );
          nextKnown = [...new Set([...state.knownJobIds, ...currentIds])];
        }

        set({
          catalogJobs: jobs,
          catalogSource: source,
          catalogLoading: false,
          knownJobIds: nextKnown,
          newJobIds: nextNew,
        });
      },

      setCatalogLoading: (loading) => set({ catalogLoading: loading }),

      markNewJobsSeen: () => set({ newJobIds: [] }),

      getNewJobs: () =>
        get()
          .newJobIds.map((id) => get().getJobById(id))
          .filter((j): j is CampusJobData => Boolean(j)),

      getSyncPayload: () => {
        const state = get();
        return {
          customCompanies: state.customCompanies,
          customJobs: state.customJobs,
          jobProgress: state.jobProgress,
          lastSelectedJobId: state.lastSelectedJobId,
          hiddenJobIds: state.hiddenJobIds,
        };
      },

      importSyncedState: (payload) => {
        const normalizedProgress = Object.fromEntries(
          Object.entries(payload.jobProgress).map(([jobId, progress]) => [
            jobId,
            normalizeJobProgress(progress),
          ])
        );
        const customJobs = payload.customJobs;
        const customCompanies = ensureCustomCompaniesForJobs(
          payload.customCompanies,
          customJobs
        );

        set({
          customCompanies,
          customJobs,
          hiddenJobIds: payload.hiddenJobIds ?? [],
          jobProgress: normalizedProgress,
          lastSelectedJobId: payload.lastSelectedJobId,
        });
      },
    }),
    {
      name: 'campus-job-storage',
      version: 6,
      partialize: (state) => ({
        customCompanies: state.customCompanies,
        customJobs: state.customJobs,
        hiddenJobIds: state.hiddenJobIds,
        jobProgress: state.jobProgress,
        lastSelectedJobId: state.lastSelectedJobId,
        knownJobIds: state.knownJobIds,
        newJobIds: state.newJobIds,
      }),
      migrate: (persisted, fromVersion) => {
        const state = persisted as {
          jobProgress?: Record<string, JobProgress>;
          hiddenJobIds?: string[];
          knownJobIds?: string[];
          newJobIds?: string[];
        };
        if (state?.jobProgress) {
          for (const key of Object.keys(state.jobProgress)) {
            state.jobProgress[key] = normalizeJobProgress(state.jobProgress[key]);
          }
        }
        if (!state.hiddenJobIds) {
          state.hiddenJobIds = [];
        }
        if (!Array.isArray(state.knownJobIds)) {
          state.knownJobIds = [];
        }
        if (!Array.isArray(state.newJobIds)) {
          state.newJobIds = [];
        }
        void fromVersion;
        return persisted as CampusJobState;
      },
    }
  )
);

export { COMPANY_COLORS } from '@/data/campus-jobs';
