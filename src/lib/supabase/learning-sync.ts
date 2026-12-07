import type { CardStatus, DistractorNote, FlashCard, ModuleType, QuizAttempt, QuizItem, QuizMastery } from '@/types';
import type { CheckInDateKey } from '@/types/streak';
import { AUTO_SOURCES, clampTaskTarget, type PlannerAutoSource, type PlannerTask } from '@/lib/planner/week';
import { mergeCheckInDates } from '@/utils/streak';
import { migrateCardStatusRecord, normalizeCardStatus } from '@/utils/cardStatus';
import { useCardStore, type HiddenCardEntry } from '@/store/useCardStore';
import { MAX_STORED_ATTEMPTS, useQuizStore } from '@/store/useQuizStore';
import { usePlannerStore } from '@/store/usePlannerStore';
import { useStreakStore } from '@/store/useStreakStore';
import { supabase } from '@/lib/supabase/client';

export interface LearningSyncPayload {
  cardStatuses: Record<string, CardStatus>;
  cardProgress: Record<string, number>;
  customCards: FlashCard[];
  modifiedCards: Record<string, Partial<FlashCard>>;
  /** 删除/隐藏台账，多端按 at 取较新的一条 */
  hiddenCards: Record<string, HiddenCardEntry>;
  favorites: FlashCard[];
  checkInDates: Record<CheckInDateKey, true>;
  /** 收藏题派生出的选择题缓存，按 cardId 存 */
  quizItems: Record<string, QuizItem>;
  /** 测验作答记录，按 id 并集去重后只留最近若干条 */
  quizAttempts: QuizAttempt[];
  /** 每题掌握度与下次到期时间，按 lastAt 取较新的一条 */
  quizMastery: Record<string, QuizMastery>;
  /** 本周计划（手动计划与自动统计任务），按 id 取 updatedAt 较新的一条 */
  plannerTasks: PlannerTask[];
  /** 计划删除台账，多端合并时压住已删任务 */
  plannerTaskDeletions: Record<string, number>;
}

interface LearningSyncRow {
  user_id: string;
  payload: LearningSyncPayload;
  updated_at: string;
}

const EMPTY_PAYLOAD: LearningSyncPayload = {
  cardStatuses: {},
  cardProgress: {},
  customCards: [],
  modifiedCards: {},
  hiddenCards: {},
  favorites: [],
  checkInDates: {},
  quizItems: {},
  quizAttempts: [],
  quizMastery: {},
  plannerTasks: [],
  plannerTaskDeletions: {},
};

const STATUS_PRIORITY: Record<CardStatus, number> = {
  unvisited: 0,
  review: 1,
  remembered: 2,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mergeCardStatus(a: CardStatus, b: CardStatus): CardStatus {
  const normalizedA = normalizeCardStatus(a);
  const normalizedB = normalizeCardStatus(b);
  return STATUS_PRIORITY[normalizedA] >= STATUS_PRIORITY[normalizedB] ? normalizedA : normalizedB;
}

function mergeFlashCardsById(local: FlashCard[], remote: FlashCard[]): FlashCard[] {
  const map = new Map<string, FlashCard>();
  for (const card of remote) map.set(card.id, card);
  for (const card of local) map.set(card.id, card);
  return [...map.values()];
}

function mergePartialCards(
  local: Record<string, Partial<FlashCard>>,
  remote: Record<string, Partial<FlashCard>>
): Record<string, Partial<FlashCard>> {
  const merged = { ...remote };
  for (const [id, value] of Object.entries(local)) {
    merged[id] = { ...remote[id], ...value };
  }
  return merged;
}

function normalizeHiddenCards(raw: unknown): Record<string, HiddenCardEntry> {
  if (!isRecord(raw)) return {};
  const result: Record<string, HiddenCardEntry> = {};
  for (const [cardId, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue;
    if (typeof value.hidden !== 'boolean') continue;
    result[cardId] = {
      hidden: value.hidden,
      at: typeof value.at === 'number' ? value.at : 0,
    };
  }
  return result;
}

/** 同一张卡两边都有记录时，取时间较新的一条（同时间以本地为准） */
function mergeHiddenCards(
  local: Record<string, HiddenCardEntry>,
  remote: Record<string, HiddenCardEntry>
): Record<string, HiddenCardEntry> {
  const merged: Record<string, HiddenCardEntry> = { ...remote };
  for (const [cardId, entry] of Object.entries(local)) {
    const remoteEntry = remote[cardId];
    if (!remoteEntry || entry.at >= remoteEntry.at) merged[cardId] = entry;
  }
  return merged;
}

function hiddenIdSet(hiddenCards: Record<string, HiddenCardEntry>): Set<string> {
  return new Set(
    Object.entries(hiddenCards)
      .filter(([, entry]) => entry.hidden)
      .map(([cardId]) => cardId)
  );
}

/**
 * 误解诊断也要跟着题目一起同步。
 * 只接受指向真实错误选项的条目，其余丢弃——跨端数据同样不可信。
 */
function normalizeDistractors(
  raw: unknown,
  answerIndex: number,
  optionCount: number
): DistractorNote[] {
  if (!Array.isArray(raw)) return [];

  const notes: DistractorNote[] = [];
  const used = new Set<number>();

  for (const entry of raw) {
    if (!isRecord(entry)) continue;

    const optionIndex = typeof entry.optionIndex === 'number' ? entry.optionIndex : NaN;
    if (!Number.isInteger(optionIndex)) continue;
    if (optionIndex < 0 || optionIndex >= optionCount) continue;
    if (optionIndex === answerIndex || used.has(optionIndex)) continue;

    const misconception = typeof entry.misconception === 'string' ? entry.misconception.trim() : '';
    if (misconception.length < 4) continue;

    const correction = typeof entry.correction === 'string' ? entry.correction.trim() : '';

    used.add(optionIndex);
    notes.push({ optionIndex, misconception, ...(correction ? { correction } : {}) });
  }

  return notes;
}

function normalizeQuizItems(raw: unknown): Record<string, QuizItem> {
  if (!isRecord(raw)) return {};
  const result: Record<string, QuizItem> = {};

  for (const [cardId, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue;

    const stem = typeof value.stem === 'string' ? value.stem : '';
    const options = Array.isArray(value.options)
      ? value.options.filter((option): option is string => typeof option === 'string')
      : [];
    const answerIndex = typeof value.answerIndex === 'number' ? value.answerIndex : -1;
    const cardVersion = typeof value.cardVersion === 'string' ? value.cardVersion : '';

    // 云端数据可能来自旧版本或被截断，缺关键字段的题目直接丢掉，宁可重新生成
    if (!stem || options.length < 2 || !cardVersion) continue;
    if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex >= options.length) continue;

    const storedVersion = typeof value.schemaVersion === 'number' ? value.schemaVersion : undefined;
    const distractors = normalizeDistractors(value.distractors, answerIndex, options.length);

    result[cardId] = {
      id: typeof value.id === 'string' ? value.id : `quiz:${cardId}`,
      cardId,
      module: (typeof value.module === 'string' ? value.module : 'custom') as ModuleType,
      chapterId: typeof value.chapterId === 'string' ? value.chapterId : '',
      question: typeof value.question === 'string' ? value.question : '',
      stem,
      options,
      answerIndex,
      explanation: typeof value.explanation === 'string' ? value.explanation : '',
      point: typeof value.point === 'string' ? value.point : '',
      ...(distractors.length > 0 ? { distractors } : {}),
      // 丢掉这个版本号的话，同步回来的题会被当成旧版反复重生成
      ...(storedVersion !== undefined ? { schemaVersion: storedVersion } : {}),
      cardVersion,
      generatedAt: typeof value.generatedAt === 'number' ? value.generatedAt : 0,
    };
  }

  return result;
}

function normalizeQuizAttempts(raw: unknown): QuizAttempt[] {
  if (!Array.isArray(raw)) return [];
  const map = new Map<string, QuizAttempt>();

  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    const id = entry.id;
    const cardId = entry.cardId;
    if (typeof id !== 'string' || !id || typeof cardId !== 'string' || !cardId) continue;

    map.set(id, {
      id,
      sessionId: typeof entry.sessionId === 'string' ? entry.sessionId : '',
      itemId: typeof entry.itemId === 'string' ? entry.itemId : '',
      cardId,
      correct: entry.correct === true,
      selectedIndex: typeof entry.selectedIndex === 'number' ? entry.selectedIndex : -1,
      at: typeof entry.at === 'number' ? entry.at : 0,
    });
  }

  return [...map.values()].sort((a, b) => b.at - a.at).slice(0, MAX_STORED_ATTEMPTS);
}

function mergeQuizItems(
  local: Record<string, QuizItem>,
  remote: Record<string, QuizItem>
): Record<string, QuizItem> {
  const merged = { ...remote };
  for (const [cardId, item] of Object.entries(local)) {
    const remoteItem = remote[cardId];
    if (!remoteItem || item.generatedAt >= remoteItem.generatedAt) merged[cardId] = item;
  }
  return merged;
}

function mergeQuizAttempts(local: QuizAttempt[], remote: QuizAttempt[]): QuizAttempt[] {
  const map = new Map<string, QuizAttempt>();
  for (const attempt of remote) map.set(attempt.id, attempt);
  for (const attempt of local) map.set(attempt.id, attempt);
  return [...map.values()].sort((a, b) => b.at - a.at).slice(0, MAX_STORED_ATTEMPTS);
}

function normalizeQuizMastery(raw: unknown): Record<string, QuizMastery> {
  if (!isRecord(raw)) return {};
  const result: Record<string, QuizMastery> = {};

  for (const [cardId, value] of Object.entries(raw)) {
    if (!isRecord(value)) continue;
    const strength = typeof value.strength === 'number'
      ? Math.max(0, Math.min(3, Math.floor(value.strength)))
      : 0;

    result[cardId] = {
      cardId,
      strength,
      dueAt: typeof value.dueAt === 'number' ? value.dueAt : 0,
      lastAt: typeof value.lastAt === 'number' ? value.lastAt : 0,
      lastCorrect: value.lastCorrect === true,
    };
  }

  return result;
}

function mergeQuizMastery(
  local: Record<string, QuizMastery>,
  remote: Record<string, QuizMastery>
): Record<string, QuizMastery> {
  const merged = { ...remote };
  for (const [cardId, entry] of Object.entries(local)) {
    const remoteEntry = remote[cardId];
    // 掌握度是有方向的（会升降级），不能像作答记录那样简单并集，只能按时间取新
    if (!remoteEntry || entry.lastAt >= remoteEntry.lastAt) merged[cardId] = entry;
  }
  return merged;
}

const AUTO_SOURCE_SET = new Set<string>(AUTO_SOURCES);

function normalizePlannerTask(raw: unknown): PlannerTask | null {
  if (!isRecord(raw)) return null;

  const id = typeof raw.id === 'string' ? raw.id : '';
  const weekStart = typeof raw.weekStart === 'string' ? raw.weekStart : '';
  const dateKey = typeof raw.dateKey === 'string' ? raw.dateKey : '';
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!id || !weekStart || !dateKey || !title) return null;

  const target = clampTaskTarget(typeof raw.target === 'number' ? raw.target : 1);
  const manualDone = Math.min(
    target,
    Math.max(0, typeof raw.manualDone === 'number' ? raw.manualDone : 0)
  );
  const autoSource =
    typeof raw.autoSource === 'string' && AUTO_SOURCE_SET.has(raw.autoSource)
      ? (raw.autoSource as PlannerAutoSource)
      : null;
  const createdAt = typeof raw.createdAt === 'number' ? raw.createdAt : 0;
  const updatedAt = typeof raw.updatedAt === 'number' ? raw.updatedAt : createdAt;
  const unit = typeof raw.unit === 'string' && raw.unit.trim() ? raw.unit.trim() : '项';

  return {
    id,
    weekStart,
    dateKey,
    title,
    target,
    unit,
    manualDone,
    checked: raw.checked === true,
    autoSource,
    createdAt,
    updatedAt,
  };
}

function normalizePlannerTasks(raw: unknown): PlannerTask[] {
  if (!Array.isArray(raw)) return [];
  const tasks: PlannerTask[] = [];
  for (const entry of raw) {
    const task = normalizePlannerTask(entry);
    // 同一 id 只留一次，避免脏数据把同一个任务算两遍
    if (task && !tasks.some((item) => item.id === task.id)) tasks.push(task);
  }
  return tasks;
}

function normalizePlannerTaskDeletions(raw: unknown): Record<string, number> {
  if (!isRecord(raw)) return {};
  return Object.fromEntries(
    Object.entries(raw).filter(([, value]) => typeof value === 'number')
  ) as Record<string, number>;
}

function plannerTaskTimestamp(task: PlannerTask): number {
  return task.updatedAt ?? task.createdAt ?? 0;
}

function mergePlannerTaskDeletions(
  local: Record<string, number>,
  remote: Record<string, number>
): Record<string, number> {
  const merged = { ...remote };
  for (const [id, at] of Object.entries(local)) {
    merged[id] = Math.max(at, merged[id] ?? 0);
  }
  return merged;
}

function mergePlannerTasks(
  local: PlannerTask[],
  remote: PlannerTask[],
  deletions: Record<string, number>
): PlannerTask[] {
  const byId = new Map<string, PlannerTask>();
  for (const task of remote) byId.set(task.id, task);

  for (const task of local) {
    const other = byId.get(task.id);
    // 计划可改可删，不能简单并集，只能按 updatedAt 取新
    if (!other || plannerTaskTimestamp(task) >= plannerTaskTimestamp(other)) {
      byId.set(task.id, task);
    }
  }

  return [...byId.values()].filter((task) => !(task.id in deletions));
}

/**
 * 校验云端拿到的 payload。
 * 结构不完整的字段一律降级为空，不让脏数据污染本地 store。
 */
export function normalizePayload(raw: unknown): LearningSyncPayload {
  if (!isRecord(raw)) return { ...EMPTY_PAYLOAD };

  return {
    cardStatuses: migrateCardStatusRecord(
      isRecord(raw.cardStatuses)
        ? (raw.cardStatuses as Record<string, CardStatus>)
        : undefined
    ),
    cardProgress: isRecord(raw.cardProgress)
      ? (Object.fromEntries(
          Object.entries(raw.cardProgress).filter(([, v]) => typeof v === 'number')
        ) as Record<string, number>)
      : {},
    customCards: Array.isArray(raw.customCards) ? (raw.customCards as FlashCard[]) : [],
    modifiedCards: isRecord(raw.modifiedCards)
      ? (raw.modifiedCards as Record<string, Partial<FlashCard>>)
      : {},
    hiddenCards: normalizeHiddenCards(raw.hiddenCards),
    favorites: Array.isArray(raw.favorites) ? (raw.favorites as FlashCard[]) : [],
    checkInDates: isRecord(raw.checkInDates)
      ? (Object.fromEntries(
          Object.entries(raw.checkInDates).filter(([, v]) => v === true)
        ) as Record<CheckInDateKey, true>)
      : {},
    quizItems: normalizeQuizItems(raw.quizItems),
    quizAttempts: normalizeQuizAttempts(raw.quizAttempts),
    quizMastery: normalizeQuizMastery(raw.quizMastery),
    plannerTasks: normalizePlannerTasks(raw.plannerTasks),
    plannerTaskDeletions: normalizePlannerTaskDeletions(raw.plannerTaskDeletions),
  };
}

export function mergeLearningPayload(
  local: LearningSyncPayload,
  remote: LearningSyncPayload | null
): LearningSyncPayload {
  if (!remote) return local;

  const cardStatuses = { ...remote.cardStatuses };
  for (const [cardId, status] of Object.entries(local.cardStatuses)) {
    cardStatuses[cardId] = remote.cardStatuses[cardId]
      ? mergeCardStatus(status, remote.cardStatuses[cardId])
      : status;
  }

  const cardProgress = { ...remote.cardProgress };
  for (const [key, index] of Object.entries(local.cardProgress)) {
    cardProgress[key] = Math.max(index, remote.cardProgress[key] ?? 0);
  }

  const hiddenCards = mergeHiddenCards(local.hiddenCards, remote.hiddenCards);
  const deleted = hiddenIdSet(hiddenCards);
  const plannerTaskDeletions = mergePlannerTaskDeletions(
    local.plannerTaskDeletions,
    remote.plannerTaskDeletions
  );

  return {
    cardStatuses,
    cardProgress,
    // 并集合并会让"本地已删除、云端还在"的卡片复活，这里用删除台账把它们压住
    customCards: mergeFlashCardsById(local.customCards, remote.customCards).filter(
      (card) => !deleted.has(card.id)
    ),
    modifiedCards: mergePartialCards(local.modifiedCards, remote.modifiedCards),
    hiddenCards,
    favorites: mergeFlashCardsById(local.favorites, remote.favorites).filter(
      (card) => !deleted.has(card.id)
    ),
    checkInDates: mergeCheckInDates(local.checkInDates, remote.checkInDates),
    quizItems: mergeQuizItems(local.quizItems, remote.quizItems),
    quizAttempts: mergeQuizAttempts(local.quizAttempts, remote.quizAttempts),
    quizMastery: mergeQuizMastery(local.quizMastery, remote.quizMastery),
    plannerTasks: mergePlannerTasks(
      local.plannerTasks,
      remote.plannerTasks,
      plannerTaskDeletions
    ),
    plannerTaskDeletions,
  };
}

function isSupabaseTableMissingError(error: { code?: string; message?: string }): boolean {
  return (
    error.code === 'PGRST205' ||
    (typeof error.message === 'string' &&
      error.message.includes("Could not find the table 'public.learning_sync'"))
  );
}

export async function fetchLearningSync(
  userId: string
): Promise<LearningSyncPayload | null> {
  const { data, error } = await supabase
    .from('learning_sync')
    .select('payload')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    if (isSupabaseTableMissingError(error)) return null;
    throw new Error(error.message);
  }
  if (!data) return null;

  return normalizePayload((data as Pick<LearningSyncRow, 'payload'>).payload);
}

export async function saveLearningSync(
  userId: string,
  payload: LearningSyncPayload
): Promise<string | null> {
  const { data, error } = await supabase
    .from('learning_sync')
    .upsert(
      {
        user_id: userId,
        payload,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    )
    .select('updated_at')
    .single();

  if (error) {
    if (isSupabaseTableMissingError(error)) return null;
    throw new Error(error.message);
  }

  return (data as Pick<LearningSyncRow, 'updated_at'>).updated_at;
}

export function isLearningSyncTableMissingError(error: unknown): boolean {
  if (error instanceof Error) {
    return error.message.includes('learning_sync') || error.message.includes('PGRST205');
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return isSupabaseTableMissingError(error as { code?: string; message?: string });
  }
  return false;
}

export function buildLearningSyncPayload(): LearningSyncPayload {
  const cardState = useCardStore.getState();
  const streakState = useStreakStore.getState();
  const quizState = useQuizStore.getState();
  const plannerState = usePlannerStore.getState();

  return {
    cardStatuses: cardState.cardStatuses,
    cardProgress: cardState.cardProgress,
    customCards: cardState.customCards,
    modifiedCards: cardState.modifiedCards,
    hiddenCards: cardState.hiddenCards,
    favorites: cardState.favorites,
    checkInDates: streakState.checkInDates,
    quizItems: quizState.items,
    quizAttempts: quizState.attempts,
    quizMastery: quizState.mastery,
    plannerTasks: plannerState.tasks,
    plannerTaskDeletions: plannerState.deletedTaskIds ?? {},
  };
}

export function applyLearningSyncPayload(payload: LearningSyncPayload): void {
  useCardStore.getState().importSyncedState({
    cardStatuses: payload.cardStatuses,
    cardProgress: payload.cardProgress,
    customCards: payload.customCards,
    modifiedCards: payload.modifiedCards,
    hiddenCards: payload.hiddenCards,
    favorites: payload.favorites,
  });
  useStreakStore.getState().importSyncedState(payload.checkInDates);
  useQuizStore.getState().importSyncedState({
    items: payload.quizItems,
    attempts: payload.quizAttempts,
    mastery: payload.quizMastery,
  });
  usePlannerStore.getState().importSyncedState({
    tasks: payload.plannerTasks,
    deletedTaskIds: payload.plannerTaskDeletions,
  });
}
