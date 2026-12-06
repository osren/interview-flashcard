import type { Company, Department, InterviewSession } from '@/types/interview';
import type {
  SharedInterview,
  SharedInterviewPayload,
  SharedInterviewQuestion,
  SharedInterviewStatus,
  SharedInterviewSummary,
} from '@/types/shared-interview';
import { questionsToInterviewMarkdown } from '@/utils/interviewMarkdown';

/** 共享表一行（数据库列名） */
export interface SharedInterviewRow {
  id: string;
  owner_id: string;
  title: string | null;
  company_name: string | null;
  department_name: string | null;
  session_name: string | null;
  interview_date: string | null;
  content_markdown?: string | null;
  questions?: unknown;
  excerpt?: string | null;
  question_count?: number | null;
  status: string | null;
  source_session_id?: string | null;
  created_at: string | null;
  updated_at: string | null;
  published_at: string | null;
  withdrawn_at: string | null;
}

const STATUSES: SharedInterviewStatus[] = ['draft', 'published', 'withdrawn'];

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function normalizeStatus(value: unknown): SharedInterviewStatus {
  return STATUSES.includes(value as SharedInterviewStatus) ? (value as SharedInterviewStatus) : 'published';
}

/** 题目快照：只保留题干与答案，丢掉掌握度、收藏等私有字段 */
export function normalizeSharedQuestions(value: unknown): SharedInterviewQuestion[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    if (typeof item !== 'object' || item === null) return [];
    const record = item as Record<string, unknown>;
    const question = asString(record.question).trim();
    if (!question) return [];
    return [{
      id: asString(record.id, `shared-q-${index}`),
      question,
      answer: asString(record.answer),
    }];
  });
}

/** 从个人笔记生成发布副本的内容，公司/岗位只作展示元信息 */
export function buildSharedInterviewPayload(input: {
  company?: Pick<Company, 'id' | 'name'> | null;
  department?: Pick<Department, 'id' | 'name'> | null;
  session: InterviewSession;
  markdown: string;
}): SharedInterviewPayload {
  const companyName = input.company?.name ?? '';
  const departmentName = input.department?.name ?? '';
  const sessionName = input.session.name ?? '';
  const title = `${companyName} · ${departmentName} · ${sessionName}`.replace(/^[\s·]+|[\s·]+$/g, '') || sessionName || '面经分享';
  const questions = normalizeSharedQuestions(input.session.questions);
  const markdown = input.markdown.trim()
    ? input.markdown
    : questionsToInterviewMarkdown(questions, title);

  return {
    title,
    companyName,
    departmentName,
    sessionName,
    interviewDate: input.session.date ?? '',
    contentMarkdown: markdown,
    questions,
    sourceCompanyId: input.company?.id ?? null,
    sourceDepartmentId: input.department?.id ?? null,
    sourceSessionId: input.session.id ?? null,
  };
}

/** Markdown 转纯文本，用于列表摘要与 SEO 描述 */
export function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~]{1,3}/g, '')
    .replace(/\|/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 列表摘要：默认 120 字，超出按字符截断 */
export function buildSharedExcerpt(markdown: string, maxLength = 120): string {
  const text = markdownToPlainText(markdown);
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}…`;
}

function baseFromRow(row: SharedInterviewRow, isOwner: boolean): SharedInterviewSummary | null {
  if (!row || typeof row.id !== 'string' || !row.id) return null;
  const questions = normalizeSharedQuestions(row.questions);
  const markdown = asString(row.content_markdown);
  const excerpt = asString(row.excerpt).trim() || buildSharedExcerpt(markdown);
  const questionCount = typeof row.question_count === 'number' ? row.question_count : questions.length;
  return {
    id: row.id,
    title: asString(row.title).trim() || asString(row.session_name).trim() || '面经分享',
    companyName: asString(row.company_name),
    departmentName: asString(row.department_name),
    sessionName: asString(row.session_name),
    interviewDate: asString(row.interview_date),
    questionCount,
    excerpt,
    status: normalizeStatus(row.status),
    publishedAt: row.published_at ?? null,
    updatedAt: row.updated_at ?? row.created_at ?? new Date(0).toISOString(),
    isOwner,
  };
}

/** 列表行 → 摘要；缺 id 的脏数据直接丢弃 */
export function normalizeSharedInterviewSummary(row: SharedInterviewRow, ownerId?: string | null): SharedInterviewSummary | null {
  return baseFromRow(row, Boolean(ownerId && row.owner_id === ownerId));
}

/** 详情行 → 完整对象 */
export function normalizeSharedInterview(row: SharedInterviewRow, ownerId?: string | null): SharedInterview | null {
  const summary = baseFromRow(row, Boolean(ownerId && row.owner_id === ownerId));
  if (!summary) return null;
  const questions = normalizeSharedQuestions(row.questions);
  return {
    ...summary,
    contentMarkdown: asString(row.content_markdown),
    questions,
    sourceSessionId: row.source_session_id ?? null,
  };
}

/** 列表页本地筛选：关键词覆盖标题/公司/岗位/摘要，公司为精确匹配 */
export function filterSharedInterviews(
  list: SharedInterviewSummary[],
  filters: { keyword?: string; company?: string } = {}
): SharedInterviewSummary[] {
  const keyword = filters.keyword?.trim().toLowerCase() ?? '';
  const company = filters.company?.trim() ?? '';
  return list.filter((item) => {
    if (company && item.companyName !== company) return false;
    if (!keyword) return true;
    return [item.title, item.companyName, item.departmentName, item.sessionName, item.excerpt]
      .join(' ')
      .toLowerCase()
      .includes(keyword);
  });
}

/** 从列表里收敛出公司筛选项，按出现次数排序 */
export function collectSharedCompanies(list: SharedInterviewSummary[]): string[] {
  const counts = new Map<string, number>();
  for (const item of list) {
    const name = item.companyName.trim();
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN')).map(([name]) => name);
}

/** 复制到个人面经时补一行出处，避免转手后失去来源 */
export function appendSharedSourceNote(markdown: string, shareId: string): string {
  const note = `> 转载自共享面经：/interviews/${shareId}`;
  const body = markdown.trimEnd();
  return body ? `${body}\n\n---\n\n${note}` : note;
}