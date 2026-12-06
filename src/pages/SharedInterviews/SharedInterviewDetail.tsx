import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Copy,
  EyeOff,
  FileText,
  Globe2,
  Loader2,
  UserRound,
} from 'lucide-react';
import { LazyMDMarkdown } from '@/components/ui/LazyMDEditor';
import { useSeoMeta } from '@/hooks/useSeoMeta';
import { fetchSharedInterview } from '@/lib/supabase/shared-interviews';
import { useInterviewStore } from '@/store/useInterviewStore';
import type { SharedInterview } from '@/types/shared-interview';
import { appendSharedSourceNote, buildSharedExcerpt } from '@/utils/shared-interview';

function formatDate(value: string) {
  if (!value) return '未设置日期';
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }).format(parsed);
}

export function SharedInterviewDetail() {
  const { shareId = '' } = useParams();
  const navigate = useNavigate();
  const createGeneratedSession = useInterviewStore((state) => state.createGeneratedSession);

  const [item, setItem] = useState<SharedInterview | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    setStatus('loading');
    setItem(null);
    setError('');
    fetchSharedInterview(shareId)
      .then((data) => {
        if (!alive) return;
        if (data) {
          setItem(data);
          setStatus('ready');
        } else {
          setStatus('missing');
        }
      })
      .catch((err) => {
        if (!alive) return;
        setError(err instanceof Error ? err.message : '读取共享面经失败');
        setStatus('error');
      });
    return () => { alive = false; };
  }, [shareId]);

  useSeoMeta(
    {
      title: item ? `${item.title} · 共享面经 | InterviewFlash` : '共享面经 | InterviewFlash',
      description: item
        ? buildSharedExcerpt(item.contentMarkdown, 140) || `来自 ${item.companyName} ${item.departmentName} 的真实面经复盘。`
        : '浏览求职者公开分享的真实面经。',
      noindex: !item,
    },
    `/interviews/${shareId}`
  );

  const handleCopy = async () => {
    if (!item) return;
    const confirmed = window.confirm(
      `复制到我的面经？\n\n会新建「${item.companyName || '未命名公司'} / ${item.departmentName || '未命名岗位'} / ${item.sessionName || '面经'}」并写入这篇文档，之后两边互不影响。`
    );
    if (!confirmed) return;
    const result = createGeneratedSession({
      companyName: item.companyName || '未命名公司',
      departmentName: item.departmentName || '未命名岗位',
      sessionName: item.sessionName || '面经',
      date: item.interviewDate,
      markdownContent: appendSharedSourceNote(item.contentMarkdown, item.id),
      questions: item.questions.map((question) => ({ ...question })),
    });
    navigate(`/interview/${result.companyId}/${result.departmentId}/${result.sessionId}`);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('复制下面的链接', window.location.href);
    }
  };

  if (status === 'loading') {
    return (
      <main className="min-h-screen bg-[#f6f5f1] px-4 py-20">
        <div className="flex items-center justify-center gap-2 text-sm text-stone-400">
          <Loader2 size={16} className="animate-spin" />
          正在读取这份面经…
        </div>
      </main>
    );
  }

  if (status !== 'ready' || !item) {
    return (
      <main className="min-h-screen bg-[#f6f5f1] px-4 py-16">
        <div className="mx-auto max-w-xl rounded-3xl border border-stone-200 bg-white p-10 text-center shadow-sm">
          <FileText className="mx-auto mb-4 text-stone-300" size={36} />
          <p className="font-semibold text-stone-700">
            {status === 'error' ? error || '读取面经失败' : '这份面经不存在或已被分享者撤回'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <Link to="/interviews" className="text-sm font-semibold text-[#3182ce] hover:underline">浏览其他共享面经</Link>
            <Link to="/interview" className="text-sm font-semibold text-stone-500 hover:underline">回到我的面经</Link>
          </div>
        </div>
      </main>
    );
  }

  const wordCount = item.contentMarkdown.replace(/\s/g, '').length;

  return (
    <main className="min-h-screen bg-[#f6f5f1] pb-16">
      <div className="sticky top-14 z-30 border-b border-stone-200/80 bg-[#f6f5f1]/95 backdrop-blur-xl lg:top-0">
        <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 sm:px-8">
          <Link
            to="/interviews"
            className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-stone-600 transition hover:bg-white hover:text-stone-900"
          >
            <ArrowLeft size={17} />
            共享面经
          </Link>
          <span className="hidden h-6 w-px bg-stone-300 sm:block" />
          <div className="min-w-0 flex-1 truncate text-xs font-medium text-stone-400">
            {[item.companyName, item.departmentName, item.sessionName].filter(Boolean).join(' / ')}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-stone-600 transition hover:border-stone-300 hover:text-stone-900"
            >
              {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
              <span className="hidden sm:inline">{copied ? '已复制' : '复制链接'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#b87935] px-4 text-sm font-bold text-white transition hover:bg-[#98602a]"
            >
              <Copy size={15} />
              复制到我的面经
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-8 px-4 pt-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10">
        <section className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-stone-500">
              <Globe2 size={12} />公开面经
            </span>
            {item.isOwner && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-600">
                <UserRound size={12} />这是你发布的
              </span>
            )}
            {item.status !== 'published' && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-stone-500">
                <EyeOff size={12} />已撤回，仅你可见
              </span>
            )}
          </div>

          <article className="overflow-clip rounded-2xl border border-stone-200 bg-white shadow-[0_16px_50px_-36px_rgba(41,37,36,0.4)]">
            <div className="border-b border-stone-100 bg-[#fcfbf8] px-6 py-5 sm:px-10">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#b87935]">
                {[item.companyName, item.departmentName].filter(Boolean).join(' / ') || '共享面经'}
              </div>
              <h1 className="font-display text-2xl font-extrabold leading-tight text-stone-900 sm:text-3xl">{item.title}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-500">
                <span className="inline-flex items-center gap-1.5"><CalendarDays size={15} />{formatDate(item.interviewDate)}</span>
                <span className="inline-flex items-center gap-1.5"><FileText size={15} />{item.questionCount} 道题</span>
                <span>{wordCount.toLocaleString('zh-CN')} 字符</span>
              </div>
            </div>
            {item.contentMarkdown.trim() ? (
              <div className="px-6 py-7 sm:px-10 sm:py-10" data-color-mode="light">
                <LazyMDMarkdown
                  source={item.contentMarkdown}
                  className="interview-markdown prose prose-stone max-w-none prose-headings:font-display prose-headings:font-extrabold prose-h1:mb-8 prose-h1:text-3xl prose-h2:mt-10 prose-h2:border-b prose-h2:border-stone-100 prose-h2:pb-3 prose-h2:text-2xl prose-h3:mt-7 prose-h3:text-lg prose-p:leading-8 prose-li:leading-8 prose-blockquote:border-l-[#c28b4f] prose-blockquote:text-stone-600 prose-a:text-[#a66a2e] prose-pre:rounded-xl prose-pre:bg-stone-900 prose-code:text-[#a66a2e]"
                />
              </div>
            ) : (
              <div className="px-6 py-14 text-center text-sm text-stone-400 sm:px-10">这份面经没有正文内容。</div>
            )}
          </article>
        </section>

        <aside className="space-y-4 lg:pt-5">
          <div className="rounded-2xl border border-stone-200 bg-white p-5">
            <div className="mb-3 text-sm font-bold text-stone-800">面试题目</div>
            {item.questions.length ? (
              <ol className="max-h-[46vh] space-y-2 overflow-y-auto pr-1 text-xs leading-5 text-stone-600">
                {item.questions.map((question, index) => (
                  <li key={question.id} className="rounded-lg border border-stone-100 bg-stone-50/70 px-3 py-2">
                    <span className="mr-1.5 font-bold text-stone-400">{index + 1}</span>
                    {question.question}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs leading-5 text-stone-400">发布时没有解析到结构化题目，可以直接看左侧文档。</p>
            )}
          </div>

          <div className="rounded-2xl border border-[#eadbc6] bg-[#f4eadb]/70 p-5">
            <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#9a6a34]">复制后可以做什么</div>
            <p className="mt-3 text-sm leading-6 text-stone-600">
              复制会在你的面经库里新建一份独立副本，可以改标题、补自己的回答、标记掌握度，也可以再发布成你自己的公开版本。
            </p>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-stone-900 px-3 text-xs font-bold text-white transition hover:bg-stone-700"
            >
              <Copy size={13} />
              复制到我的面经
            </button>
          </div>

          <div className="rounded-2xl border border-stone-200/80 bg-white/60 p-4 text-xs leading-5 text-stone-400">
            内容由分享者发布，仅代表个人面试经历，请自行核实信息。
          </div>
        </aside>
      </div>
    </main>
  );
}