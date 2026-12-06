import { describe, expect, it } from 'vitest';
import type { Company, Department, InterviewSession } from '@/types/interview';
import type { SharedInterviewRow } from '@/utils/shared-interview';
import {
  appendSharedSourceNote,
  buildSharedExcerpt,
  buildSharedInterviewPayload,
  collectSharedCompanies,
  filterSharedInterviews,
  markdownToPlainText,
  normalizeSharedInterview,
  normalizeSharedQuestions,
  normalizeSharedInterviewSummary,
} from '@/utils/shared-interview';

const company: Company = { id: 'c1', name: '美团', color: 'yellow', departments: [] };
const department: Department = { id: 'd1', name: '前端', sessions: [] };

const session: InterviewSession = {
  id: 's1',
  name: '一面',
  date: '2026-11-20',
  status: 'passed',
  questions: [
    { id: 'q1', question: '讲讲事件循环', answer: '宏任务微任务' },
    { id: 'q2', question: 'React 合成事件', answer: '事件委托' },
  ],
  markdownContent: '# 美团一面\n\n## 问题\n\n- 事件循环\n- React 合成事件',
  mastery: { q1: 3 },
  updatedAt: 1,
};

const row = (overrides: Partial<SharedInterviewRow> = {}): SharedInterviewRow => ({
  id: 'share-1',
  owner_id: 'u1',
  title: '美团 · 前端 · 一面',
  company_name: '美团',
  department_name: '前端',
  session_name: '一面',
  interview_date: '2026-11-20',
  content_markdown: '# 标题\n\n正文内容正文内容',
  questions: [{ id: 'q1', question: '事件循环', answer: '微任务' }],
  excerpt: '',
  question_count: null,
  status: 'published',
  source_session_id: 's1',
  created_at: '2026-11-20T10:00:00.000Z',
  updated_at: '2026-11-21T10:00:00.000Z',
  published_at: '2026-11-20T10:00:00.000Z',
  withdrawn_at: null,
  ...overrides,
});

describe('buildSharedInterviewPayload', () => {
  it('拼出标题并只保留题目题干与答案', () => {
    const payload = buildSharedInterviewPayload({ company, department, session, markdown: session.markdownContent! });
    expect(payload.title).toBe('美团 · 前端 · 一面');
    expect(payload.questions).toEqual([
      { id: 'q1', question: '讲讲事件循环', answer: '宏任务微任务' },
      { id: 'q2', question: 'React 合成事件', answer: '事件委托' },
    ]);
    expect(payload.questions[0]).not.toHaveProperty('mastery');
    expect(payload.sourceSessionId).toBe('s1');
    expect(payload.interviewDate).toBe('2026-11-20');
  });

  it('文档为空时用题目回退生成正文', () => {
    const payload = buildSharedInterviewPayload({ company, department, session, markdown: '   ' });
    expect(payload.contentMarkdown).toContain('事件循环');
  });

  it('缺少公司/岗位时不产生空分隔符', () => {
    const payload = buildSharedInterviewPayload({ company: null, department: null, session, markdown: 'x' });
    expect(payload.title).toBe('一面');
    expect(payload.companyName).toBe('');
  });
});

describe('markdownToPlainText / buildSharedExcerpt', () => {
  it('去掉标题、列表、代码与链接标记', () => {
    const text = markdownToPlainText('# 标题\n\n- [链接](https://a.com)\n```js\nconst a = 1\n```\n**加粗**正文');
    expect(text).not.toContain('#');
    expect(text).not.toContain('```');
    expect(text).toContain('链接');
    expect(text).toContain('加粗正文');
  });

  it('超长内容按长度截断并补省略号', () => {
    const excerpt = buildSharedExcerpt('字'.repeat(300), 100);
    expect(excerpt.endsWith('…')).toBe(true);
    expect(excerpt.length).toBe(101);
  });
});

describe('normalizeSharedInterview', () => {
  it('映射成前端结构并识别作者本人', () => {
    const item = normalizeSharedInterview(row(), 'u1');
    expect(item?.companyName).toBe('美团');
    expect(item?.status).toBe('published');
    expect(item?.isOwner).toBe(true);
    expect(item?.questionCount).toBe(1);
    expect(item?.excerpt.length).toBeGreaterThan(0);
  });

  it('他人访问时 isOwner 为 false，未知状态回退为 published', () => {
    const item = normalizeSharedInterview(row({ status: 'weird' }), 'u2');
    expect(item?.isOwner).toBe(false);
    expect(item?.status).toBe('published');
  });

  it('缺 id 的行丢弃', () => {
    expect(normalizeSharedInterview(row({ id: '' }))).toBeNull();
    expect(normalizeSharedInterviewSummary(row({ id: '' }))).toBeNull();
  });

  it('题目里的脏数据被过滤', () => {
    expect(normalizeSharedQuestions([{ question: '' }, null, { question: 'ok', answer: 'a' }])).toEqual([
      { id: 'shared-q-2', question: 'ok', answer: 'a' },
    ]);
    expect(normalizeSharedQuestions('not-array')).toEqual([]);
  });

  it('摘要优先用数据库列，缺省时从正文推导', () => {
    const withColumn = normalizeSharedInterviewSummary(row({ excerpt: '已有摘要' }));
    expect(withColumn?.excerpt).toBe('已有摘要');
    const derived = normalizeSharedInterviewSummary(row({ content_markdown: '## 小节\n\n正文' }));
    expect(derived?.excerpt).toBe('小节 正文');
  });
});

const summaries = [
  { ...normalizeSharedInterviewSummary(row())!, id: 'a' },
  { ...normalizeSharedInterviewSummary(row({ id: 'b', company_name: '字节', title: '字节 · 前端' }))!, id: 'b' },
  { ...normalizeSharedInterviewSummary(row({ id: 'c', company_name: '字节', title: '字节 · 后端' }))!, id: 'c' },
];

describe('filterSharedInterviews / collectSharedCompanies', () => {
  it('按关键词匹配标题与公司', () => {
    expect(filterSharedInterviews(summaries, { keyword: '字节' }).map((item) => item.id)).toEqual(['b', 'c']);
    expect(filterSharedInterviews(summaries, { keyword: '不存在' })).toEqual([]);
  });

  it('公司筛选为精确匹配', () => {
    expect(filterSharedInterviews(summaries, { company: '美团' }).map((item) => item.id)).toEqual(['a']);
  });

  it('公司选项按出现次数排序', () => {
    expect(collectSharedCompanies(summaries)).toEqual(['字节', '美团']);
  });
});

describe('appendSharedSourceNote', () => {
  it('在文末追加上出处链接', () => {
    const result = appendSharedSourceNote('# 正文', 'share-1');
    expect(result.endsWith('> 转载自共享面经：/interviews/share-1')).toBe(true);
  });

  it('空文档只留出处', () => {
    expect(appendSharedSourceNote('   ', 'x')).toBe('> 转载自共享面经：/interviews/x');
  });
});