import { describe, expect, it } from 'vitest';
import { formatLlmQuotaLabel, formatLlmQuotaResetLabel } from '../quota';
import type { LlmQuotaInfo } from '../types';

function buildQuota(overrides: Partial<LlmQuotaInfo> = {}): LlmQuotaInfo {
  return {
    model: 'deepseek-chat',
    dailyLimit: 30,
    usedToday: 4,
    remaining: 26,
    balance: null,
    ...overrides,
  };
}

describe('formatLlmQuotaLabel', () => {
  it('普通用户显示今日剩余次数', () => {
    expect(formatLlmQuotaLabel(buildQuota())).toBe('deepseek-chat · 今日剩余 26/30 次');
  });

  it('白名单账号显示不限次数并带上今日用量', () => {
    const label = formatLlmQuotaLabel(
      buildQuota({ unlimited: true, dailyLimit: 30, usedToday: 42, remaining: 30 })
    );
    expect(label).toBe('deepseek-chat · 不限次数（今日已用 42 次）');
  });

  it('额度为 0 时仍按剩余 0 展示，由 isQuotaExhausted 决定提示', () => {
    expect(formatLlmQuotaLabel(buildQuota({ usedToday: 30, remaining: 0 }))).toBe(
      'deepseek-chat · 今日剩余 0/30 次'
    );
  });
});

describe('formatLlmQuotaResetLabel', () => {
  it('普通用户显示下次重置时间', () => {
    const resetAt = new Date(2026, 11, 9, 0, 0, 0).toISOString();
    expect(formatLlmQuotaResetLabel(buildQuota({ resetAt }))).toBe('12-09 00:00 重置');
  });

  it('白名单账号不显示重置提示', () => {
    expect(formatLlmQuotaResetLabel(buildQuota({ unlimited: true, resetAt: new Date().toISOString() }))).toBeNull();
  });

  it('缺少 resetAt 时返回 null', () => {
    expect(formatLlmQuotaResetLabel(buildQuota())).toBeNull();
  });
});