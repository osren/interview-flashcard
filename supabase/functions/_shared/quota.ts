import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

export interface AiQuotaSnapshot {
  used: number;
  limit: number;
  remaining: number;
  /** 白名单账号：不受每日次数限制 */
  unlimited: boolean;
}

export interface AiQuotaConsumeResult extends AiQuotaSnapshot {
  ok: boolean;
  /** 同一 turn_id 的重复调用命中幂等分支时为 true */
  deduplicated?: boolean;
}

/** 普通用户每日调用次数上限（可用 env AI_DAILY_LIMIT 覆盖） */
const DEFAULT_DAILY_LIMIT = 30;

/**
 * 白名单账号扣减时使用的“伪上限”：仍然走同一条 SQL 记录用量与幂等，
 * 但永远判 ok=true，实际不设限。
 */
const UNLIMITED_LIMIT = 1_000_000;

export interface DeepSeekBalanceSnapshot {
  isAvailable: boolean;
  totalBalance: string | null;
  currency: string;
}

export function getDailyLimit(): number {
  const raw = Deno.env.get('AI_DAILY_LIMIT') ?? String(DEFAULT_DAILY_LIMIT);
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_DAILY_LIMIT;
}

export function getDefaultModel(): string {
  return Deno.env.get('AI_DEFAULT_MODEL') ?? 'deepseek-chat';
}

export function getQuotaAdminEmail(): string {
  return (Deno.env.get('AI_QUOTA_ADMIN_EMAIL') ?? '1529924810@qq.com').trim().toLowerCase();
}

export function isQuotaAdmin(email: string | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === getQuotaAdminEmail();
}

/**
 * 不受每日次数限制的白名单邮箱：
 * env AI_QUOTA_WHITELIST（逗号分隔，默认含开发者账号）+ AI_QUOTA_ADMIN_EMAIL。
 */
export function getQuotaWhitelist(): string[] {
  const raw = Deno.env.get('AI_QUOTA_WHITELIST') ?? '1529924810@qq.com';
  const emails = raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  emails.push(getQuotaAdminEmail());
  return Array.from(new Set(emails));
}

export function isQuotaWhitelisted(email: string | null | undefined): boolean {
  if (!email) return false;
  return getQuotaWhitelist().includes(email.trim().toLowerCase());
}

/** 下一次额度重置时间（北京时间次日 00:00） */
export function getQuotaResetAt(now: Date = new Date()): string {
  const offsetMs = 8 * 60 * 60 * 1000;
  const shanghai = new Date(now.getTime() + offsetMs);
  const nextUtcMs =
    Date.UTC(shanghai.getUTCFullYear(), shanghai.getUTCMonth(), shanghai.getUTCDate() + 1) - offsetMs;
  return new Date(nextUtcMs).toISOString();
}

export function createServiceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  return createClient(url, key);
}

export async function getUserQuota(
  admin: SupabaseClient,
  userId: string,
  email?: string | null
): Promise<AiQuotaSnapshot> {
  const limit = getDailyLimit();
  const unlimited = isQuotaWhitelisted(email);
  const { data, error } = await admin.rpc('get_ai_quota', {
    p_user_id: userId,
    p_limit: limit,
  });

  if (error || !data) {
    return { used: 0, limit, remaining: limit, unlimited };
  }

  const payload = data as { used?: number; limit?: number };
  const used = Number(payload.used ?? 0);
  const effectiveLimit = Number(payload.limit ?? limit);
  return {
    used,
    limit: effectiveLimit,
    remaining: Math.max(0, effectiveLimit - used),
    unlimited,
  };
}

export async function consumeUserQuota(
  admin: SupabaseClient,
  userId: string,
  turnId?: string | null,
  email?: string | null
): Promise<AiQuotaConsumeResult> {
  const limit = getDailyLimit();
  const unlimited = isQuotaWhitelisted(email);
  const consumeLimit = unlimited ? UNLIMITED_LIMIT : limit;
  const turn = typeof turnId === 'string' && turnId.trim() ? turnId.trim() : null;
  const { data, error } = await admin.rpc('try_consume_ai_quota', {
    p_user_id: userId,
    p_limit: consumeLimit,
    p_turn_id: turn,
  });

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to consume AI quota');
  }

  const payload = data as { ok?: boolean; used?: number; limit?: number; deduplicated?: boolean };
  const used = Number(payload.used ?? 0);

  if (unlimited) {
    // 白名单：用量照常记录，但对外按「不限次数」呈现
    return {
      ok: true,
      used,
      limit,
      remaining: limit,
      unlimited: true,
      deduplicated: Boolean(payload.deduplicated),
    };
  }

  const effectiveLimit = Number(payload.limit ?? limit);
  return {
    ok: Boolean(payload.ok),
    used,
    limit: effectiveLimit,
    remaining: Math.max(0, effectiveLimit - used),
    unlimited: false,
    deduplicated: Boolean(payload.deduplicated),
  };
}

export async function fetchDeepSeekBalance(apiKey: string): Promise<DeepSeekBalanceSnapshot | null> {
  try {
    const response = await fetch('https://api.deepseek.com/user/balance', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!response.ok) return null;

    const data = await response.json() as {
      is_available?: boolean;
      balance_infos?: Array<{
        currency?: string;
        total_balance?: string;
      }>;
    };

    const info = data.balance_infos?.[0];
    return {
      isAvailable: Boolean(data.is_available),
      totalBalance: info?.total_balance ?? null,
      currency: info?.currency ?? 'CNY',
    };
  } catch {
    return null;
  }
}

export async function resetTodayQuota(admin: SupabaseClient): Promise<number> {
  const { data, error } = await admin
    .from('ai_usage_daily')
    .delete()
    .gte('call_count', 0)
    .select('user_id');

  if (error) {
    throw new Error(error.message);
  }

  return data?.length ?? 0;
}

export function quotaExceededResponse(quota: AiQuotaSnapshot): Response {
  return new Response(
    JSON.stringify({
      error: 'QUOTA_EXCEEDED',
      detail: `今日 AI 额度已用完（${quota.used}/${quota.limit}），请明日再试`,
      quota,
    }),
    {
      status: 429,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Content-Type': 'application/json',
      },
    }
  );
}
