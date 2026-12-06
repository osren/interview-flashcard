import type { InterviewQuestion } from '@/types/interview';

/** 公开副本状态：草稿不对外，published 可匿名浏览，withdrawn 仅作者可见 */
export type SharedInterviewStatus = 'draft' | 'published' | 'withdrawn';

/** 对外展示的题目只保留题干与答案，不带掌握度、收藏等个人状态 */
export type SharedInterviewQuestion = Pick<InterviewQuestion, 'id' | 'question' | 'answer'>;

/** 列表卡片需要的轻量字段，不拉取正文 */
export interface SharedInterviewSummary {
  id: string;
  title: string;
  companyName: string;
  departmentName: string;
  sessionName: string;
  interviewDate: string;
  questionCount: number;
  excerpt: string;
  status: SharedInterviewStatus;
  publishedAt: string | null;
  updatedAt: string;
  isOwner: boolean;
}

/** 公开详情页的完整数据 */
export interface SharedInterview extends SharedInterviewSummary {
  contentMarkdown: string;
  questions: SharedInterviewQuestion[];
  sourceSessionId: string | null;
}

/** 发布时写入共享表的内容，字段与个人笔记解耦 */
export interface SharedInterviewPayload {
  title: string;
  companyName: string;
  departmentName: string;
  sessionName: string;
  interviewDate: string;
  contentMarkdown: string;
  questions: SharedInterviewQuestion[];
  sourceCompanyId: string | null;
  sourceDepartmentId: string | null;
  sourceSessionId: string | null;
}