import { describe, expect, it } from 'vitest';
import type { FlashCard, QuizAttempt, QuizItem } from '@/types';
import { cardFingerprint, QUIZ_SCHEMA_VERSION } from '../fingerprint';
import { buildReviewQueue, buildRoundPlan, freshQuotaFor } from '../round';

const card = (id: string, question = `问题 ${id}`, answer = `答案 ${id} 的一段解释`): FlashCard => ({
  id,
  module: 'core',
  chapterId: 'javascript',
  question,
  answer,
  tags: [],
  status: 'unvisited',
});

const itemFor = (source: FlashCard, generatedAt = 1): QuizItem => ({
  id: `quiz:${source.id}`,
  cardId: source.id,
  module: source.module,
  chapterId: source.chapterId,
  question: source.question,
  stem: '以下哪个说法正确？',
  options: ['甲', '乙', '丙', '丁'],
  answerIndex: 0,
  explanation: '解析',
  point: '考点',
  schemaVersion: QUIZ_SCHEMA_VERSION,
  cardVersion: cardFingerprint(source),
  generatedAt,
});

const attempt = (cardId: string, correct: boolean, at: number): QuizAttempt => ({
  id: `${at}:quiz:${cardId}`,
  sessionId: 'session',
  itemId: `quiz:${cardId}`,
  cardId,
  correct,
  selectedIndex: correct ? 0 : 1,
  at,
});

const noRandom = () => 0.42;

describe('buildRoundPlan', () => {
  it('收藏为空时不出题', () => {
    const plan = buildRoundPlan({ cards: [], items: {}, attempts: [], random: noRandom });
    expect(plan.total).toBe(0);
    expect(plan.reuse).toHaveLength(0);
    expect(plan.toGenerate).toHaveLength(0);
  });

  it('题目数不超过卡片数，重复收藏的同一张卡只出一次', () => {
    const cards = [card('a'), card('b'), card('b')];
    const plan = buildRoundPlan({ cards, items: {}, attempts: [], size: 10, random: noRandom });

    expect(plan.total).toBe(2);
    expect(plan.toGenerate.map((c) => c.id).sort()).toEqual(['a', 'b']);
  });

  it('答错过的题优先于一次没做过的题', () => {
    const cards = [card('a'), card('b'), card('c'), card('d')];
    const attempts = [
      attempt('a', false, 100),
      attempt('a', false, 200),
      attempt('a', false, 300),
      attempt('b', false, 400),
      attempt('d', true, 500),
    ];

    // size 3：薄弱题配额 2 道（a、b），新题配额 1 道（c），答对过的 d 不入选
    const plan = buildRoundPlan({ cards, items: {}, attempts, size: 3, random: noRandom });
    expect(plan.toGenerate.map((c) => c.id).sort()).toEqual(['a', 'b', 'c']);
  });

  it('卡片没改过就复用缓存题目，不重复生成', () => {
    const cards = [card('a'), card('b')];
    const items = { a: itemFor(cards[0]), b: itemFor(cards[1]) };

    const plan = buildRoundPlan({ cards, items, attempts: [], size: 10, random: noRandom });
    expect(plan.reuse.map((i) => i.cardId).sort()).toEqual(['a', 'b']);
    expect(plan.toGenerate).toHaveLength(0);
  });

  it('卡片答案被编辑后，旧题目过期、需要重新生成', () => {
    const original = card('a');
    const items = { a: itemFor(original) };
    const edited = card('a', '新的问题', '新的答案');

    const plan = buildRoundPlan({
      cards: [edited],
      items,
      attempts: [],
      size: 10,
      random: noRandom,
    });

    expect(plan.reuse).toHaveLength(0);
    expect(plan.toGenerate).toHaveLength(1);
    expect(plan.toGenerate[0].id).toBe('a');
  });

  it('到期题优先于未到期题，同时给新题留位置', () => {
    const cards = [card('a'), card('b'), card('c'), card('d')];
    const now = 1_800_000_000_000;
    const mastery = {
      a: { cardId: 'a', strength: 1, dueAt: now - 1000, lastAt: now - 2000, lastCorrect: true },
      b: { cardId: 'b', strength: 1, dueAt: now + 1000, lastAt: now - 2000, lastCorrect: true },
      d: { cardId: 'd', strength: 0, dueAt: now - 1000, lastAt: now - 2000, lastCorrect: false },
    };

    // size 3：到期配额 2 道（a、d），新题配额 1 道（c），未到期的 b 让位
    const plan = buildRoundPlan({
      cards,
      items: {},
      attempts: [],
      mastery,
      size: 3,
      now,
      random: noRandom,
    });

    expect(plan.toGenerate.map((c) => c.id).sort()).toEqual(['a', 'c', 'd']);
  });

  it('上一代题目（没有结构版本）即使卡片没改过也重生成', () => {
    const source = card('a');
    const legacy = { ...itemFor(source), schemaVersion: undefined };

    const plan = buildRoundPlan({
      cards: [source],
      items: { a: legacy },
      attempts: [],
      size: 10,
      random: noRandom,
    });

    expect(plan.reuse).toHaveLength(0);
    expect(plan.toGenerate.map((c) => c.id)).toEqual(['a']);
  });

  it('刚练过的卡在 mixed 模式换一道新题，旧题留作兜底', () => {
    const now = 1_800_000_000_000;
    const source = card('a');
    const items = { a: itemFor(source) };
    // 12 小时内刚答过这张卡
    const attempts = [attempt('a', true, now - 60 * 1000)];

    const plan = buildRoundPlan({
      cards: [source],
      items,
      attempts,
      size: 10,
      now,
      random: noRandom,
    });

    expect(plan.reuse).toHaveLength(0);
    expect(plan.toGenerate.map((c) => c.id)).toEqual(['a']);
    // 旧题要能被拿去兜底，也要作为「上次考过的角度」传给模型
    expect(plan.refresh.map((i) => i.cardId)).toEqual(['a']);
  });

  it('很久以前练过的卡继续复用，不为了一点新鲜感白烧额度', () => {
    const now = 1_800_000_000_000;
    const source = card('a');
    const items = { a: itemFor(source) };
    const attempts = [attempt('a', true, now - 20 * 60 * 60 * 1000)];

    const plan = buildRoundPlan({
      cards: [source],
      items,
      attempts,
      size: 10,
      now,
      random: noRandom,
    });

    expect(plan.reuse).toHaveLength(1);
    expect(plan.toGenerate).toHaveLength(0);
  });

  it('错题重练不换问法，还是原来那道题', () => {
    const now = 1_800_000_000_000;
    const source = card('a');
    const items = { a: itemFor(source) };
    const attempts = [attempt('a', false, now - 60 * 1000)];
    const mastery = {
      a: { cardId: 'a', strength: 0, dueAt: now - 1000, lastAt: now - 60 * 1000, lastCorrect: false },
    };

    const plan = buildRoundPlan({
      cards: [source],
      items,
      attempts,
      mastery,
      mode: 'review',
      size: 5,
      now,
      random: noRandom,
    });

    expect(plan.reuse.map((i) => i.cardId)).toEqual(['a']);
    expect(plan.toGenerate).toHaveLength(0);
  });
});

describe('freshQuotaFor', () => {
  it('到期积压重时只留 1 道新题，先把欠账还完', () => {
    expect(freshQuotaFor(10, 10, 8)).toBe(1);
  });

  it('积压中等时保留 20%', () => {
    expect(freshQuotaFor(10, 4, 8)).toBe(2);
  });

  it('积压很轻时多给新题，最多 40%', () => {
    expect(freshQuotaFor(10, 1, 8)).toBe(4);
  });

  it('没有新题可出时配额为 0，不会占位置', () => {
    expect(freshQuotaFor(10, 10, 0)).toBe(0);
  });
});

describe('错题重练', () => {
  const now = 1_800_000_000_000;
  const entry = (cardId: string, strength: number, dueAt: number, lastCorrect: boolean) => ({
    cardId,
    strength,
    dueAt,
    lastAt: now - 2000,
    lastCorrect,
  });

  it('只从最近答错的题里组卷，答对过的和没测过的都不掺', () => {
    const cards = [card('a'), card('b'), card('c')];
    const mastery = {
      a: entry('a', 0, now - 1000, false),
      b: entry('b', 2, now - 1000, true),
      // c 从没测过
    };

    const plan = buildRoundPlan({
      cards,
      items: {},
      attempts: [],
      mastery,
      mode: 'review',
      now,
      random: noRandom,
    });

    expect(plan.total).toBe(1);
    expect(plan.toGenerate.map((c) => c.id)).toEqual(['a']);
  });

  it('错题超过默认上限时只取 5 道，避免一轮压得太重', () => {
    const cards = Array.from({ length: 8 }, (_, index) => card(`c${index}`));
    const mastery = Object.fromEntries(
      cards.map((source, index) => [
        source.id,
        entry(source.id, 0, now - index * 1000, false),
      ])
    );

    const plan = buildRoundPlan({
      cards,
      items: {},
      attempts: [],
      mastery,
      mode: 'review',
      now,
      random: noRandom,
    });

    expect(plan.total).toBe(5);
  });

  it('错题队列按到期时间从早到晚排，并带上错误次数', () => {
    const cards = [card('a'), card('b')];
    const attempts = [
      attempt('a', false, now - 3000),
      attempt('a', false, now - 2000),
      attempt('b', false, now - 1000),
    ];
    const mastery = {
      a: entry('a', 0, now - 5000, false),
      b: entry('b', 0, now - 1000, false),
    };

    const queue = buildReviewQueue({ cards, attempts, mastery, now });

    expect(queue.map((item) => item.cardId)).toEqual(['a', 'b']);
    expect(queue[0].wrongCount).toBe(2);
  });
});
