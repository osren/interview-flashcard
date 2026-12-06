import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Globe2,
  Loader2,
  Lock,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/Auth';
import {
  fetchOwnSharedInterview,
  publishSharedInterview,
  withdrawSharedInterview,
} from '@/lib/supabase/shared-interviews';
import type { Company, Department, InterviewSession } from '@/types/interview';
import type { SharedInterview } from '@/types/shared-interview';
import { buildSharedExcerpt, buildSharedInterviewPayload } from '@/utils/shared-interview';

interface InterviewShareDialogProps {
  open: boolean;
  onClose: () => void;
  company?: Company | null;
  department?: Department | null;
  session: InterviewSession;
  markdown: string;
  /** 当前文档是否有尚未保存的修改，用于提示发布范围 */
  isDirty: boolean;
}

export function shareUrl(shareId: string): string {
  return `${window.location.origin}/interviews/${shareId}`;
}

export function InterviewShareDialog({
  open,
  onClose,
  company,
  department,
  session,
  markdown,
  isDirty,
}: InterviewShareDialogProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [share, setShare] = useState<SharedInterview | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<'publish' | 'withdraw' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);

  const payload = useMemo(
    () => buildSharedInterviewPayload({ company, department, session, markdown }),
    [company, department, session, markdown]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const existing = await fetchOwnSharedInterview(session.id);
      setShare(existing);
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取分享状态失败');
    } finally {
      setLoading(false);
    }
  }, [session.id]);

  useEffect(() => {
    if (!open) return;
    setNotice('');
    setCopied(false);
    if (!user || !session.id) {
      setShare(null);
      return;
    }
    void load();
  }, [open, user, session.id, load]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handlePublish = async () => {
    setBusy('publish');
    setError('');
    setNotice('');
    try {
      const result = await publishSharedInterview(payload);
      setNotice(result.created ? '已发布，公开链接现在可以访问' : '公开内容已更新');
      const existing = await fetchOwnSharedInterview(session.id);
      setShare(existing);
    } catch (err) {
      setError(err instanceof Error ? err.message : '发布失败，请稍后重试');
    } finally {
      setBusy(null);
    }
  };

  const handleWithdraw = async () => {
    if (!share) return;
    if (!window.confirm('撤回后公开链接立即失效，浏览者无法再访问。确定撤回吗？')) return;
    setBusy('withdraw');
    setError('');
    setNotice('');
    try {
      await withdrawSharedInterview(share.id);
      setShare({ ...share, status: 'withdrawn' });
      setNotice('已撤回，链接已失效');
    } catch (err) {
      setError(err instanceof Error ? err.message : '撤回失败，请稍后重试');
    } finally {
      setBusy(null);
    }
  };

  const handleCopy = async () => {
    if (!share) return;
    try {
      await navigator.clipboard.writeText(shareUrl(share.id));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('复制失败，请手动选中链接复制');
    }
  };

  if (!open) return null;

  const published = share?.status === 'published';
  const withdrawn = share?.status === 'withdrawn';
  const excerpt = buildSharedExcerpt(payload.contentMarkdown, 200);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-stone-900/40 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="分享面经"
        className="my-6 w-full max-w-2xl overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
      >
        <div className="flex items-start gap-3 border-b border-stone-100 px-5 py-4 sm:px-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f6eee3] text-[#a66a2e]">
            <Share2 size={17} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-stone-900">分享这场面经</h2>
            <p className="mt-0.5 text-xs text-stone-500">发布后其他人可浏览，并可复制到自己的面经库。</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-600"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 py-5 sm:px-6">
          {!user ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm leading-6 text-amber-800">
              分享需要登录账号，发布内容会记录在你的账号下，方便后续更新或撤回。请先在右上角登录后再试。
            </div>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 font-semibold text-stone-600">
                  <Globe2 size={12} /> 公开可见
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 font-semibold text-stone-600">
                  <Lock size={12} /> 只读
                </span>
                {loading && <span className="inline-flex items-center gap-1.5 text-stone-400"><Loader2 size={12} className="animate-spin" />读取分享状态…</span>}
                {!loading && published && <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600"><Check size={12} />已发布</span>}
                {!loading && withdrawn && <span className="inline-flex items-center gap-1.5 font-semibold text-stone-500"><RotateCcw size={12} />已撤回</span>}
                {!loading && !share && <span className="text-stone-400">尚未发布</span>}
              </div>

              <div className="rounded-2xl border border-stone-200 bg-[#fcfbf8] p-4">
                <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#b87935]">即将公开的内容</div>
                <h3 className="mt-2 font-display text-lg font-extrabold leading-snug text-stone-900">{payload.title}</h3>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                  {payload.companyName && <span>{payload.companyName}</span>}
                  {payload.departmentName && <span>{payload.departmentName}</span>}
                  {payload.sessionName && <span>{payload.sessionName}</span>}
                  {payload.interviewDate && <span>面试日期 {payload.interviewDate}</span>}
                  <span>{payload.questions.length} 道题</span>
                  <span>{payload.contentMarkdown.replace(/\s/g, '').length.toLocaleString('zh-CN')} 字符</span>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-xs leading-6 text-stone-600">{excerpt || '当前文档还没有内容，发布后只是一个空壳。'}</p>
                {payload.contentMarkdown.replace(/\s/g, '').length > 200 && (
                  <p className="mt-2 text-[11px] text-stone-400">以上为开头摘要，完整正文会一并公开。</p>
                )}
              </div>

              <div className="mt-3 rounded-xl border border-stone-200/80 bg-white px-3.5 py-3 text-[11px] leading-5 text-stone-500">
                不会公开：通过/未通过状态、题目掌握度、收藏、AI 简历来源，以及你的其他面经笔记。
                发布的是当前文档内容{isDirty ? '（包含尚未保存的修改）' : ''}，复制后对方修改不会影响你的版本。
              </div>

              {share && (
                <div className="mt-4">
                  <label className="mb-1.5 block text-xs font-semibold text-stone-500" htmlFor="share-link">公开链接</label>
                  <div className="flex items-center gap-2">
                    <input
                      id="share-link"
                      readOnly
                      value={shareUrl(share.id)}
                      onFocus={(event) => event.currentTarget.select()}
                      className="min-w-0 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-600 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopy()}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-600 transition hover:border-stone-300 hover:text-stone-900"
                    >
                      {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                      {copied ? '已复制' : '复制'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { onClose(); navigate(`/interviews/${share.id}`); }}
                      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-600 transition hover:border-stone-300 hover:text-stone-900"
                    >
                      <ExternalLink size={14} />
                      打开
                    </button>
                  </div>
                  {withdrawn && <p className="mt-1.5 text-[11px] text-stone-400">已撤回的链接不可访问，重新发布会复用同一个链接。</p>}
                </div>
              )}

              {error && (
                <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-5 text-rose-700">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              {notice && (
                <div role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs leading-5 text-emerald-700">
                  <Check size={14} className="mt-0.5 shrink-0" />
                  <span>{notice}</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-100 px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-xl border border-stone-200 bg-white px-4 text-sm font-semibold text-stone-600 transition hover:bg-stone-50"
          >
            关闭
          </button>
          {user && (
            <>
              {published && (
                <button
                  type="button"
                  onClick={() => void handleWithdraw()}
                  disabled={busy !== null}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 text-sm font-semibold text-rose-600 transition hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                >
                  {busy === 'withdraw' ? <Loader2 size={15} className="animate-spin" /> : <RotateCcw size={15} />}
                  撤回分享
                </button>
              )}
              <button
                type="button"
                onClick={() => void handlePublish()}
                disabled={busy !== null || loading}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#b87935] px-4 text-sm font-bold text-white transition hover:bg-[#98602a] disabled:cursor-not-allowed disabled:bg-stone-300"
              >
                {busy === 'publish' ? <Loader2 size={15} className="animate-spin" /> : <Share2 size={15} />}
                {published ? '更新公开内容' : withdrawn ? '重新发布' : '发布到共享'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}