import { isSupabaseConfigured, supabase } from '@/lib/supabase/client';
import type { SharedInterview, SharedInterviewPayload, SharedInterviewSummary } from '@/types/shared-interview';
import {
  buildSharedExcerpt,
  normalizeSharedInterview,
  normalizeSharedInterviewSummary,
  type SharedInterviewRow,
} from '@/utils/shared-interview';

const TABLE = 'shared_interviews';

/** 列表页只需要的列，避免为摘要拉全文 */
const SUMMARY_COLUMNS =
  'id, owner_id, title, company_name, department_name, session_name, interview_date, excerpt, question_count, status, published_at, updated_at, created_at';

const DETAIL_COLUMNS = `${SUMMARY_COLUMNS}, content_markdown, questions, source_session_id`;

export class SharedInterviewError extends Error {
  readonly code: 'not_configured' | 'table_missing' | 'unauthorized' | 'unknown';

  constructor(message: string, code: SharedInterviewError['code'] = 'unknown') {
    super(message);
    this.name = 'SharedInterviewError';
    this.code = code;
  }
}

function isTableMissing(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === 'PGRST205' ||
    error.code === '42P01' ||
    (typeof error.message === 'string' && error.message.includes(TABLE));
}

function toError(error: { code?: string; message?: string } | null, fallback: string): SharedInterviewError {
  if (isTableMissing(error)) {
    return new SharedInterviewError('共享面经表尚未创建，请先执行 supabase 迁移', 'table_missing');
  }
  return new SharedInterviewError(error?.message || fallback, 'unknown');
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.id ?? null;
}

function toRow(payload: SharedInterviewPayload) {
  return {
    title: payload.title,
    company_name: payload.companyName,
    department_name: payload.departmentName,
    session_name: payload.sessionName,
    interview_date: payload.interviewDate,
    content_markdown: payload.contentMarkdown,
    questions: payload.questions,
    excerpt: buildSharedExcerpt(payload.contentMarkdown),
    question_count: payload.questions.length,
    source_company_id: payload.sourceCompanyId,
    source_department_id: payload.sourceDepartmentId,
    source_session_id: payload.sourceSessionId,
  };
}

export interface PublishSharedResult {
  id: string;
  created: boolean;
}

/**
 * 发布或更新公开副本：同一场个人面经只维护一条共享记录，
 * 已存在就覆盖内容并重新置为已发布（撤回后重新发布走同一条，链接不变）。
 */
export async function publishSharedInterview(payload: SharedInterviewPayload): Promise<PublishSharedResult> {
  if (!isSupabaseConfigured) {
    throw new SharedInterviewError('未配置 Supabase，暂时无法发布共享面经', 'not_configured');
  }
  const userId = await currentUserId();
  if (!userId) {
    throw new SharedInterviewError('登录后才能发布共享面经', 'unauthorized');
  }

  const now = new Date().toISOString();
  const existingId = payload.sourceSessionId
    ? await findOwnShareId(userId, payload.sourceSessionId)
    : null;

  if (existingId) {
    const { error } = await supabase
      .from(TABLE)
      .update({ ...toRow(payload), status: 'published', published_at: now, withdrawn_at: null, updated_at: now })
      .eq('id', existingId)
      .eq('owner_id', userId);
    if (error) throw toError(error, '更新共享面经失败');
    return { id: existingId, created: false };
  }

  const { data, error } = await supabase
    .from(TABLE)
    .insert({ ...toRow(payload), owner_id: userId, status: 'published', published_at: now, updated_at: now })
    .select('id')
    .single();
  if (error) throw toError(error, '发布共享面经失败');
  const id = (data as { id?: string } | null)?.id;
  if (!id) throw new SharedInterviewError('发布成功但未返回共享 ID', 'unknown');
  return { id, created: true };
}

async function findOwnShareId(userId: string, sourceSessionId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from(TABLE)
    .select('id')
    .eq('owner_id', userId)
    .eq('source_session_id', sourceSessionId)
    .order('updated_at', { ascending: false })
    .limit(1);
  if (error) {
    if (isTableMissing(error)) return null;
    throw toError(error, '读取分享状态失败');
  }
  return (data?.[0] as { id?: string } | undefined)?.id ?? null;
}

/** 撤回：状态转为 withdrawn，公开页立即不可访问，记录保留供作者重新发布 */
export async function withdrawSharedInterview(id: string): Promise<void> {
  if (!isSupabaseConfigured) {
    throw new SharedInterviewError('未配置 Supabase，暂时无法撤回', 'not_configured');
  }
  const userId = await currentUserId();
  if (!userId) throw new SharedInterviewError('登录后才能撤回分享', 'unauthorized');
  const now = new Date().toISOString();
  const { error } = await supabase
    .from(TABLE)
    .update({ status: 'withdrawn', withdrawn_at: now, updated_at: now })
    .eq('id', id)
    .eq('owner_id', userId);
  if (error) throw toError(error, '撤回失败');
}

/** 当前用户在某场个人面经上已有的共享记录（含已撤回），用于分享弹窗回显 */
export async function fetchOwnSharedInterview(sourceSessionId: string): Promise<SharedInterview | null> {
  if (!isSupabaseConfigured || !sourceSessionId) return null;
  const userId = await currentUserId();
  if (!userId) return null;
  const { data, error } = await supabase
    .from(TABLE)
    .select(DETAIL_COLUMNS)
    .eq('owner_id', userId)
    .eq('source_session_id', sourceSessionId)
    .order('updated_at', { ascending: false })
    .limit(1);
  if (error) {
    if (isTableMissing(error)) return null;
    throw toError(error, '读取分享状态失败');
  }
  const row = data?.[0] as SharedInterviewRow | undefined;
  return row ? normalizeSharedInterview(row, userId) : null;
}

/** 公开详情：已撤回或不存在时返回 null；作者本人仍可打开自己的记录 */
export async function fetchSharedInterview(id: string): Promise<SharedInterview | null> {
  if (!isSupabaseConfigured || !id) return null;
  const userId = await currentUserId();
  const { data, error } = await supabase
    .from(TABLE)
    .select(DETAIL_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) {
    // 非 uuid 的分享 ID 直接当作不存在，不向前端抛数据库语法错误
    if (isTableMissing(error) || error.code === '22P02') return null;
    throw toError(error, '读取共享面经失败');
  }
  if (!data) return null;
  const row = data as SharedInterviewRow;
  if (row.status !== 'published' && row.owner_id !== userId) return null;
  return normalizeSharedInterview(row, userId);
}

/** 公开列表：只返回已发布内容，按发布时间倒序 */
export async function listSharedInterviews(limit = 60): Promise<SharedInterviewSummary[]> {
  if (!isSupabaseConfigured) return [];
  const userId = await currentUserId();
  const { data, error } = await supabase
    .from(TABLE)
    .select(SUMMARY_COLUMNS)
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) {
    if (isTableMissing(error)) return [];
    throw toError(error, '读取共享面经列表失败');
  }
  return (data ?? [])
    .map((row) => normalizeSharedInterviewSummary(row as SharedInterviewRow, userId))
    .filter((item): item is SharedInterviewSummary => Boolean(item));
}