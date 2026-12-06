import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  FileText,
  Globe2,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Share2,
  UserRound,
} from 'lucide-react';
import { useSeoMeta } from '@/hooks/useSeoMeta';
import { listSharedInterviews } from '@/lib/supabase/shared-interviews';
import { collectSharedCompanies, filterSharedInterviews } from '@/utils/shared-interview';
import type { SharedInterviewSummary } from '@/types/shared-interview';

function formatDate(value: string) {
  if (!value) return '';
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' }).format(parsed);
}

export function SharedInterviewIndex() {
  useSeoMeta({
    title: '共享面经 · 真实面试复盘 | InterviewFlash',
    description: '浏览其他求职者发布的真实面经：按公司、岗位与关键词筛选，查看完整面试问题与复盘笔记，并可一键复制到自己的面经库。',
    noindex: false,
  }, '/interviews');

  const [items, setItems] = useState<SharedInterviewSummary[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [keyword, setKeyword] = useState('');
  const [company, setCompany] = useState('');

  const load = async () => {
    setStatus('loading');
    setError('');
    try {
      setItems(await listSharedInterviews());
      setStatus('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取共享面经失败');
      setStatus('error');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const companies = useMemo(() => collectSharedCompanies(items), [items]);
  const filtered = useMemo(() => filterSharedInterviews(items, { keyword, company }), [items, keyword, company]);

  return (
    <main className="min-h-screen bg-[#f6f5f1] pb-16">
      <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#a27b42]">
              <Globe2 size={14} />
              Shared interviews
            </div>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-stone-900 sm:text-4xl">共享面经</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-500">
              这里是被公开的整场面经：问题、回答要点和复盘结构都在文档里。看到合适的可以复制到自己的面经库继续补充。
            </p>
          </div>
          <Link
            to="/interview"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-600 transition hover:border-stone-300 hover:text-stone-900"
          >
            <MessageSquare size={16} />
            我的面经
          </Link>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <div className="flex h-10 min-w-[240px] flex-1 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 focus-within:border-[#d8bd97]">
            <Search size={15} className="text-stone-400" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="搜索公司、岗位、关键词"
              aria-label="搜索共享面经"
              className="min-w-0 flex-1 border-0 bg-transparent text-sm text-stone-700 outline-none placeholder:text-stone-400"
            />
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-500 transition hover:text-stone-800"
          >
            <RefreshCw size={13} className={status === 'loading' ? 'animate-spin' : ''} />
            刷新
          </button>
        </div>

        {companies.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCompany('')}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${company ? 'border-stone-200 bg-white text-stone-500 hover:border-stone-300' : 'border-[#b87935] bg-[#b87935] text-white'}`}
            >
              全部公司
            </button>
            {companies.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setCompany((current) => (current === name ? '' : name))}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${company === name ? 'border-[#b87935] bg-[#b87935] text-white' : 'border-stone-200 bg-white text-stone-500 hover:border-stone-300'}`}
              >
                {name}
              </button>
            ))}
          </div>
        )}

        {status === 'loading' && (
          <div className="mt-12 flex items-center justify-center gap-2 text-sm text-stone-400">
            <Loader2 size={16} className="animate-spin" />
            正在读取共享面经…
          </div>
        )}

        {status === 'error' && (
          <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
            {error}
            <button type="button" onClick={() => void load()} className="ml-2 font-semibold underline">重试</button>
          </div>
        )}

        {status === 'ready' && filtered.length === 0 && (
          <div className="mt-10 rounded-3xl border border-dashed border-stone-300 bg-white/70 px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f6eee3] text-[#a66a2e]">
              <Share2 size={24} />
            </div>
            <h2 className="font-display text-lg font-bold text-stone-800">
              {items.length === 0 ? '还没有公开的面经' : '没有匹配的结果'}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
              {items.length === 0
                ? '在「我的面经」里打开任意一场面试，点右上角的「分享」即可把这场面经发布到这里。'
                : '换个关键词或清空公司筛选再试试。'}
            </p>
            <Link
              to="/interview"
              className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-stone-900 px-4 text-sm font-bold text-white transition hover:bg-stone-700"
            >
              去我的面经
              <ArrowRight size={15} />
            </Link>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((item) => (
              <Link
                key={item.id}
                to={`/interviews/${item.id}`}
                className="group flex flex-col rounded-2xl border border-stone-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#d8bd97] hover:shadow-[0_16px_40px_-32px_rgba(41,37,36,0.5)]"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-stone-400">
                  {item.companyName && (
                    <span className="inline-flex items-center gap-1 text-[#a66a2e]"><Building2 size={12} />{item.companyName}</span>
                  )}
                  {item.departmentName && <span>{item.departmentName}</span>}
                  {item.interviewDate && <span>{formatDate(item.interviewDate)}</span>}
                  {item.isOwner && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-600">
                      <UserRound size={11} />我发布的
                    </span>
                  )}
                </div>
                <h2 className="font-display text-lg font-extrabold leading-snug text-stone-900 group-hover:text-[#98602a]">
                  {item.title}
                </h2>
                {item.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-6 text-stone-500">{item.excerpt}</p>}
                <div className="mt-auto flex items-center gap-3 pt-4 text-[11px] font-medium text-stone-400">
                  <span className="inline-flex items-center gap-1"><FileText size={12} />{item.questionCount} 道题</span>
                  <span className="ml-auto inline-flex items-center gap-1 font-semibold text-[#a66a2e]">
                    查看全文
                    <ArrowRight size={12} className="transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}