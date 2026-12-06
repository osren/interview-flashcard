import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  MapPin,
  RefreshCw,
  Sparkles,
  PartyPopper,
} from 'lucide-react';
import type { CampusJobData } from '@/types/campus-job';
import { useCampusJobStore } from '@/store/useCampusJobStore';
import {
  APPLICATION_STATUS_COLORS,
  JOB_CATEGORY_LABELS,
  TIER_CONFIG,
  TIER_RANK,
  formatApplicationStatusLabel,
} from '@/data/campus-jobs';
import { cn } from '@/utils/cn';

const BATCH_SIZE = 5;

/** 可推荐岗位排序：按优先级 S>A>B>edge，同级按匹配置信度降序。 */
function sortRecommendable(jobs: CampusJobData[]): CampusJobData[] {
  return [...jobs].sort((a, b) => {
    const rank = TIER_RANK[a.tier] - TIER_RANK[b.tier];
    if (rank !== 0) return rank;
    return b.match.confidence - a.match.confidence;
  });
}

export function RecommendTab() {
  const getAllJobs = useCampusJobStore((s) => s.getAllJobs);
  const getProgress = useCampusJobStore((s) => s.getProgress);
  const getJobById = useCampusJobStore((s) => s.getJobById);
  const setJobStatus = useCampusJobStore((s) => s.setJobStatus);
  // 订阅进度数据本身：进度变更时触发重渲染，刷新已投态与推荐池
  const jobProgress = useCampusJobStore((s) => s.jobProgress);
  const newJobIds = useCampusJobStore((s) => s.newJobIds);
  const getNewJobs = useCampusJobStore((s) => s.getNewJobs);
  const markNewJobsSeen = useCampusJobStore((s) => s.markNewJobsSeen);

  // 推荐池：排除「不建议投递(skip)」与已有投递/终止记录的岗位
  const recommendable = useMemo(() => {
    return sortRecommendable(
      getAllJobs().filter((job) => {
        if (job.tier === 'skip') return false;
        const progress = getProgress(job.id);
        if (progress && progress.statusHistory.length > 0) return false;
        return true;
      })
    );
  }, [getAllJobs, getProgress, jobProgress]);

  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [excludeIds, setExcludeIds] = useState<ReadonlySet<string>>(new Set());

  const draw = useCallback(
    (exclude: ReadonlySet<string>) => {
      const fresh = recommendable.filter((j) => !exclude.has(j.id));
      // 排除上一批后不足 5 个时，回退到完整候选池，避免空批
      const pool = fresh.length >= BATCH_SIZE ? fresh : recommendable;
      return pool.slice(0, BATCH_SIZE).map((j) => j.id);
    },
    [recommendable]
  );

  // 首次绘制；候选池变化后若当前批次全部失效，自动补一批
  useEffect(() => {
    if (batchIds.length === 0) {
      setBatchIds(draw(new Set()));
      return;
    }
    const stillValid = batchIds.filter((id) => recommendable.some((j) => j.id === id));
    if (stillValid.length === 0 && recommendable.length > 0) {
      setBatchIds(draw(excludeIds));
    }
  }, [recommendable, batchIds, draw, excludeIds]);

  const newJobs = useMemo(() => getNewJobs(), [getNewJobs, newJobIds]);

  const refresh = () => {
    const next = draw(new Set(batchIds));
    setExcludeIds(new Set(batchIds));
    setBatchIds(next);
  };

  const handleToggleApplied = (job: CampusJobData) => {
    setJobStatus(job.id, 'applied');
  };

  const batchJobs = useMemo(() => {
    const valid = batchIds
      .map((id) => getJobById(id))
      .filter((j): j is CampusJobData => Boolean(j))
      .filter((j) => recommendable.some((r) => r.id === j.id));
    // 被标记/失效后自动从候选池补位，保持一批 5 张
    const existing = new Set(valid.map((j) => j.id));
    const fillers = recommendable
      .filter((j) => !existing.has(j.id))
      .slice(0, BATCH_SIZE - valid.length);
    return [...valid, ...fillers];
  }, [batchIds, getJobById, recommendable]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 surface-panel rounded-2xl px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#eefbf0] to-[#eef6ff] flex items-center justify-center flex-shrink-0">
            <Sparkles size={18} className="text-[#58CC02]" />
          </div>
          <div className="min-w-0">
            <h3 className="font-extrabold text-ink-primary text-sm">推荐速投</h3>
            <p className="text-xs text-ink-secondary truncate">
              每次为你挑出 {BATCH_SIZE} 个待投岗位，已投与不建议的不再出现
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs font-bold text-ink-secondary tabular-nums">
            剩余 {recommendable.length} 个可投
          </span>
          <button
            type="button"
            onClick={refresh}
            disabled={recommendable.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-bold text-[#58CC02] bg-[#eefbf0] rounded-xl hover:bg-[#dcf5e0] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <RefreshCw size={15} />
            换一批
          </button>
        </div>
      </div>

      {newJobs.length > 0 && (
        <div className="rounded-2xl border-2 border-[#1CB0F6]/30 bg-[#eef6ff] p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles size={16} className="text-[#1CB0F6] shrink-0" />
              <p className="font-extrabold text-sm text-ink-primary">
                今日新增 {newJobs.length} 个岗位
              </p>
            </div>
            <button
              type="button"
              onClick={markNewJobsSeen}
              className="text-xs font-bold text-[#1CB0F6] hover:underline flex-shrink-0"
            >
              标记已读
            </button>
          </div>
          <ul className="space-y-1.5">
            {newJobs.slice(0, 3).map((job) => {
              const url = job.details.job_url?.trim() || null;
              const line = `${job.basic.company} · ${job.basic.position}`;
              return (
                <li key={job.id}>
                  {url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-[#1CB0F6] hover:underline"
                    >
                      {line}
                    </a>
                  ) : (
                    <span className="text-xs text-ink-secondary">{line}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {batchJobs.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center">
          <PartyPopper size={32} className="mx-auto text-[#58CC02] mb-3" />
          <h4 className="font-extrabold text-ink-primary mb-1">可推荐岗位已清空</h4>
          <p className="text-sm text-ink-secondary">
            非不建议的岗位基本都已投递，可到「秋招职位」查看全部或补充新岗位。
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {batchJobs.map((job) => {
            const progress = getProgress(job.id);
            const isApplied = Boolean(progress && progress.status !== 'rejected');
            const tier = TIER_CONFIG[job.tier];
            const jobUrl = job.details.job_url?.trim() || null;

            return (
              <div
                key={job.id}
                className={cn(
                  'surface-card rounded-2xl border-2 p-4 flex flex-col gap-3 transition-all',
                  isApplied ? 'border-[#58CC02]/30 bg-[#f7fcf5]' : 'border-transparent'
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-ink-primary truncate">
                        {job.basic.company}
                      </span>
                      {job.source === 'custom' && (
                        <span className="text-[9px] font-bold px-1 py-0.5 rounded bg-[#f7f7f7] text-ink-secondary flex-shrink-0">
                          自定义
                        </span>
                      )}
                    </div>
                    <h4 className="font-bold text-sm text-ink-primary mt-0.5 leading-snug">
                      {job.basic.position}
                    </h4>
                    <p className="flex items-center gap-1 text-xs text-ink-secondary mt-0.5">
                      <MapPin size={12} className="flex-shrink-0" />
                      <span className="truncate">{job.basic.location || '地点待定'}</span>
                    </p>
                  </div>
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded-lg bg-[#eefbf0] text-[#58CC02] flex-shrink-0"
                    title={tier.description}
                  >
                    {tier.emoji} {tier.label}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <span className="px-2 py-0.5 rounded-lg bg-[#eef6ff] text-[#1CB0F6] text-[10px] font-bold">
                    {JOB_CATEGORY_LABELS[job.match.category]}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-[#fff8e6] text-[#b8860b] text-[10px] font-bold">
                    conf {job.match.confidence.toFixed(2)}
                  </span>
                  {progress && (
                    <span
                      className="px-2 py-0.5 rounded-lg text-[10px] font-bold"
                      style={{
                        color: APPLICATION_STATUS_COLORS[progress.status],
                        backgroundColor: `${APPLICATION_STATUS_COLORS[progress.status]}18`,
                      }}
                    >
                      {formatApplicationStatusLabel(progress.status, progress.rejectReason)}
                    </span>
                  )}
                </div>

                {job.extended.jd_summary && (
                  <p className="text-xs text-ink-secondary leading-relaxed line-clamp-2">
                    {job.extended.jd_summary}
                  </p>
                )}

                {job.extended.tech_stack.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {job.extended.tech_stack.slice(0, 4).map((tag) => (
                      <span
                        key={tag}
                        className="px-1.5 py-0.5 rounded-md bg-[#f7f7f7] text-[10px] font-bold text-ink-secondary"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-auto flex items-center gap-2 pt-1">
                  {jobUrl ? (
                    <a
                      href={jobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1CB0F6] text-white text-sm font-bold hover:opacity-90 transition-opacity"
                    >
                      去投递
                      <ExternalLink size={14} />
                    </a>
                  ) : (
                    <span className="flex-1 text-center px-3 py-2 rounded-xl bg-[#f7f7f7] text-xs font-bold text-ink-secondary">
                      暂无投递链接
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleApplied(job)}
                    aria-pressed={isApplied}
                    className={cn(
                      'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold border-2 transition-all',
                      isApplied
                        ? 'bg-[#58CC02] text-white border-[#58CC02]'
                        : 'border-[#e5e5e5] text-ink-secondary hover:border-[#58CC02] hover:text-[#58CC02]'
                    )}
                  >
                    <Check size={15} />
                    {isApplied ? '已投' : '标记已投'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
