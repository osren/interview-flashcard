import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, BookMarked, FileText, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import { useInterviewStore } from '@/store/useInterviewStore';
import { useInterviewResumeSource } from '@/hooks/useInterviewResumeSource';
import { useLlmQuota } from '@/hooks/useLlmQuota';
import { LlmQuotaBadge } from '@/components/AI/LlmQuotaBadge';
import { StreamMarkdown } from '@/components/AI/StreamMarkdown';
import { parseInterviewGuideMarkdown } from '@/lib/llm/prompts/interview-guide';
import { generateInterviewGuideBatches, generateMockInterviewGuide } from '@/lib/llm/interviewGuideRun';
import type { Company } from '@/types/interview';

interface InterviewGenerateDialogProps {
  open: boolean;
  onClose: () => void;
  companies: Company[];
  /** 从「按 JD 模拟面试」入口进来时直接落在 JD 模式 */
  initialMode?: GenerateMode;
}

type GenerateMode = 'list' | 'jd';

const inputClass =
  'w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-violet-300 focus:ring-2 focus:ring-violet-100';

const labelClass = 'mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-stone-500';

export function InterviewGenerateDialog({ open, onClose, companies, initialMode = 'list' }: InterviewGenerateDialogProps) {
  const navigate = useNavigate();
  const createGeneratedSession = useInterviewStore((state) => state.createGeneratedSession);
  const { quota, loading: quotaLoading, error: quotaError, refresh, canUseAi } = useLlmQuota();
  const {
    pdfOptions,
    markdownOptions,
    resumeKey,
    choose,
    selectedResume,
    selectedStatus,
    fallbackMarkdown,
  } = useInterviewResumeSource({ active: open });

  const [mode, setMode] = useState<GenerateMode>('list');
  const [company, setCompany] = useState('');
  const [department, setDepartment] = useState('');
  const [sessionName, setSessionName] = useState('');
  const [date, setDate] = useState('');
  const [questions, setQuestions] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [output, setOutput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const generationRef = useRef(0);

  useEffect(() => () => { generationRef.current += 1; }, []);

  // 每次打开都回到入口指定的模式（JD 入口直接落到模拟面试）
  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    if (initialMode === 'jd') {
      setSessionName((current) => (current.trim() ? current : '模拟面试'));
    }
  }, [open, initialMode]);

  const companyOptions = useMemo(() => companies.map((item) => item.name), [companies]);
  const departmentOptions = useMemo(
    () => (companies.find((item) => item.name === company)?.departments ?? []).map((item) => item.name),
    [companies, company]
  );

  // 流式过程中每来一个 chunk 都重新解析整篇文档代价太高，等生成结束再解析
  const parsedQuestions = useMemo(
    () => (isStreaming ? [] : parseInterviewGuideMarkdown(output)),
    [output, isStreaming]
  );

  const handleClose = () => {
    generationRef.current += 1;
    setIsStreaming(false);
    setError('');
    onClose();
  };

  /** 切到 JD 模式时给个默认场次，省得用户还要自己想叫什么 */
  const switchMode = (next: GenerateMode) => {
    if (next === mode) return;
    setMode(next);
    setError('');
    if (next === 'jd' && !sessionName.trim()) setSessionName('模拟面试');
  };

  const handleGenerate = async () => {
    if (isStreaming || !canUseAi) return;
    const trimmedCompany = company.trim();
    const trimmedDepartment = department.trim();
    const trimmedSession = sessionName.trim();
    if (!trimmedCompany || !trimmedDepartment || !trimmedSession) {
      setError('请先填写公司、岗位和面试场次');
      return;
    }
    if (mode === 'list' && !questions.trim()) {
      setError('请先粘贴整理好的面试问题');
      return;
    }
    if (mode === 'jd' && jobDescription.trim().length < 20) {
      setError('请粘贴岗位 JD（至少 20 字），AI 会按 JD 要求出题');
      return;
    }
    if (!selectedResume || !selectedResume.text.trim()) {
      setError('当前选中的简历没有可注入的文本，请换一份');
      return;
    }

    const generation = ++generationRef.current;
    setOutput('');
    setError('');
    setProgress('');
    setIsStreaming(true);

    try {
      if (mode === 'jd') {
        // 模拟面试固定 10 题，单次生成即可
        const result = await generateMockInterviewGuide({
          company: trimmedCompany,
          position: trimmedDepartment,
          sessionName: trimmedSession,
          sessionDate: date,
          jobDescription,
          resumeText: selectedResume.text,
          onProgress: ({ fullText }) => {
            if (generationRef.current !== generation) return;
            setOutput(fullText);
          },
          isAborted: () => generationRef.current !== generation,
        });
        if (generationRef.current !== generation) return;
        setOutput(result);
        setProgress('');
      } else {
        // 长清单会按「主问题 + 其追问」分批生成，避免单次 max_tokens 被撑满导致截断
        const result = await generateInterviewGuideBatches({
          company: trimmedCompany,
          position: trimmedDepartment,
          sessionName: trimmedSession,
          sessionDate: date,
          questions,
          resumeText: selectedResume.text,
          onProgress: ({ fullText, done, total }) => {
            if (generationRef.current !== generation) return;
            setOutput(fullText);
            setProgress(total > 1 ? `第 ${Math.min(done + 1, total)}/${total} 批` : '');
          },
          isAborted: () => generationRef.current !== generation,
        });
        if (generationRef.current !== generation) return;
        setOutput(result);
        setProgress('');
      }
    } catch (cause) {
      if (generationRef.current !== generation) return;
      setError(cause instanceof Error ? cause.message : 'AI 生成失败，请稍后重试');
    } finally {
      if (generationRef.current === generation) {
        setIsStreaming(false);
        setProgress('');
      }
      void refresh();
    }
  };

  const handleSave = () => {
    if (!output.trim()) return;
    const result = createGeneratedSession({
      companyName: company,
      departmentName: department,
      sessionName,
      date,
      markdownContent: output,
      questions: parsedQuestions,
    });
    handleClose();
    navigate(`/interview/${result.companyId}/${result.departmentId}/${result.sessionId}`);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-stone-900/40 p-4 backdrop-blur-sm">
      <div role="dialog" aria-modal="true" aria-label="AI 生成面经" className="my-6 w-full max-w-5xl overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl">
        <div className="flex items-center gap-3 border-b border-stone-100 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600"><Sparkles size={18} /></div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-stone-800">AI 生成面经</h2>
            <p className="text-[11px] text-stone-400">
              {mode === 'jd'
                ? '贴进岗位 JD，AI 按 JD 要求结合你的简历出 10 道模拟面试题'
                : '贴进整理好的问题，按所选简历与候选人背景生成可复习的分点答案'}
            </p>
          </div>
          <LlmQuotaBadge quota={quota} loading={quotaLoading} error={quotaError} onRefresh={refresh} className="max-w-[120px] text-right" />
          <button type="button" onClick={handleClose} aria-label="关闭" className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-600"><X size={18} /></button>
        </div>

        <div className="grid gap-4 p-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => switchMode('list')}
                aria-pressed={mode === 'list'}
                className={`rounded-lg px-2 py-1.5 transition ${mode === 'list' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-500 hover:text-stone-700'}`}
              >
                粘贴题目
              </button>
              <button
                type="button"
                onClick={() => switchMode('jd')}
                aria-pressed={mode === 'jd'}
                className={`rounded-lg px-2 py-1.5 transition ${mode === 'jd' ? 'bg-white text-stone-800 shadow-sm' : 'text-stone-500 hover:text-stone-700'}`}
              >
                岗位 JD 模拟
              </button>
            </div>

            <div>
              <label htmlFor="gen-company" className={labelClass}>公司</label>
              <input id="gen-company" list="gen-company-options" value={company} onChange={(event) => setCompany(event.target.value)} placeholder="如：字节跳动" className={inputClass} />
              <datalist id="gen-company-options">{companyOptions.map((name) => <option key={name} value={name} />)}</datalist>
            </div>

            <div>
              <label htmlFor="gen-department" className={labelClass}>岗位</label>
              <input id="gen-department" list="gen-department-options" value={department} onChange={(event) => setDepartment(event.target.value)} placeholder="如：前端开发工程师 - APM" className={inputClass} />
              <datalist id="gen-department-options">{departmentOptions.map((name) => <option key={name} value={name} />)}</datalist>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="gen-session" className={labelClass}>面试场次</label>
                <input id="gen-session" value={sessionName} onChange={(event) => setSessionName(event.target.value)} placeholder="如：技术一面" className={inputClass} />
              </div>
              <div>
                <label htmlFor="gen-date" className={labelClass}>面试日期</label>
                <input id="gen-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className={inputClass} />
              </div>
            </div>

            <div>
              <label htmlFor="gen-resume" className={labelClass}>
                <BookMarked size={12} />
                注入的简历
              </label>
              <select id="gen-resume" value={resumeKey} onChange={(event) => choose(event.target.value)} className={inputClass}>
                {pdfOptions.length > 0 && (
                  <optgroup label="上传的 PDF">
                    {pdfOptions.map((option) => (
                      <option key={option.key} value={option.key}>
                        {option.label} · {option.meta}{option.disabled ? ' · 无文字层' : ''}
                      </option>
                    ))}
                  </optgroup>
                )}
                {markdownOptions.length > 0 && (
                  <optgroup label="Markdown 简历">
                    {markdownOptions.map((option) => (
                      <option key={option.key} value={option.key} disabled={option.disabled}>
                        {option.label}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <div className="mt-1.5 space-y-1.5">
                <p className="flex items-start gap-1 text-[10px] leading-4 text-stone-400">
                  <FileText size={11} className="mt-0.5 shrink-0" />
                  {selectedStatus === 'ready' && selectedResume
                    ? `将注入 ${selectedResume.text.replace(/\s/g, '').length.toLocaleString('zh-CN')} 字，来源：${selectedResume.meta}`
                    : selectedStatus === 'extracting'
                      ? '正在从 PDF 提取文字…'
                      : selectedStatus === 'pending'
                        ? '该 PDF 尚未提取文字，正在准备'
                        : '当前没有可注入的简历正文'}
                </p>
                {selectedStatus === 'empty' && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2">
                    <p className="flex items-start gap-1 text-[10px] leading-4 text-amber-700">
                      <AlertTriangle size={11} className="mt-0.5 shrink-0" />
                      这份 PDF{selectedResume?.kind === 'pdf' ? '没有文字层，提取结果是空的（设计稿导出时文字常被转成轮廓）' : '没有正文'}，无法注入。可以换一份 PDF，或直接用下面的 Markdown 简历。
                    </p>
                    {fallbackMarkdown && (
                      <button
                        type="button"
                        onClick={() => choose(fallbackMarkdown.key)}
                        className="mt-1.5 rounded-lg bg-white px-2 py-1 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200 transition hover:bg-amber-100"
                      >
                        改用「{fallbackMarkdown.label}」
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div>
              {mode === 'jd' ? (
                <>
                  <label htmlFor="gen-jd" className={labelClass}>
                    岗位 JD
                  </label>
                  <textarea
                    id="gen-jd"
                    value={jobDescription}
                    onChange={(event) => setJobDescription(event.target.value)}
                    rows={9}
                    maxLength={4000}
                    placeholder={'把招聘网站的 JD 原文贴进来即可，例如：\n负责商家端 SaaS 前端开发；熟悉 React / TypeScript；有性能优化与工程化经验；了解 Node.js 者优先…'}
                    className={`${inputClass} resize-y text-xs leading-6`}
                  />
                  <div className="mt-1 flex items-center justify-between text-[10px] text-stone-400">
                    <span>JD 与简历会一起送进模型，按 JD 权重出 10 道题</span>
                    <span>{jobDescription.length}/4000</span>
                  </div>
                </>
              ) : (
                <>
                  <label htmlFor="gen-questions" className={labelClass}>
                    面试问题（每行一条，或用序号）
                  </label>
                  <textarea
                    id="gen-questions"
                    value={questions}
                    onChange={(event) => setQuestions(event.target.value)}
                    rows={9}
                    maxLength={6000}
                    placeholder={'1. 自我介绍\n2. 你们项目的性能监控是怎么做的？\n3. LCP 从 3.4s 降到 2.1s 具体做了什么\n4. React 的 Fiber 了解吗'}
                    className={`${inputClass} resize-y font-mono text-xs leading-6`}
                  />
                  <div className="mt-1 flex items-center justify-between text-[10px] text-stone-400">
                    <span>公司 / 岗位 / 场次会写入面经目录</span>
                    <span>{questions.length}/6000</span>
                  </div>
                </>
              )}
            </div>

            {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-600">{error}</p>}

            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={isStreaming || !canUseAi || selectedStatus !== 'ready'}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:bg-stone-300"
            >
              {isStreaming ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
              {isStreaming
                ? (progress ? `正在生成 ${progress}…` : '正在生成…')
                : mode === 'jd'
                  ? '生成模拟面经'
                  : '一键生成面经'}
            </button>
            {!canUseAi && !quotaLoading && <p className="text-[11px] leading-5 text-stone-400">登录并确认 AI 额度后即可生成。</p>}
          </div>

          <div className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-stone-50/60">
            <div className="flex items-center justify-between border-b border-stone-100 px-4 py-2.5 text-xs text-stone-500">
              <span className="font-semibold text-stone-700">Markdown 预览</span>
              <span>{parsedQuestions.length ? `已解析 ${parsedQuestions.length} 道题` : '等待生成'}</span>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {output ? (
                <StreamMarkdown content={output} streaming={isStreaming} />
              ) : (
                <div className="flex h-full min-h-40 flex-col items-center justify-center gap-2 text-center text-xs text-stone-400">
                  <Sparkles size={22} className="text-stone-300" />
                  <p>{mode === 'jd' ? '填好公司、岗位并贴进 JD 后点击「生成模拟面经」' : '填写左侧信息后点击「一键生成面经」'}</p>
                  <p>生成结果可直接保存为一场面经，题目会自动进入收藏与掌握度追踪</p>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-stone-100 bg-white px-4 py-3">
              <p className="text-[11px] leading-5 text-stone-400">答案分点、每点带加粗概括，可直接在详情页继续编辑。</p>
              <button
                type="button"
                onClick={handleSave}
                disabled={!output.trim() || isStreaming}
                className="flex shrink-0 items-center gap-2 rounded-xl bg-[#b87935] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a26a2c] disabled:bg-stone-300"
              >
                <BookMarked size={15} />
                保存到面经
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
