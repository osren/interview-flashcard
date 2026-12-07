import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { Progress } from '@/components/ui';
import { useCampusJobStore } from '@/store/useCampusJobStore';
import { usePlannerStore } from '@/store/usePlannerStore';
import { useQuizStore } from '@/store/useQuizStore';
import { useStreakStore } from '@/store/useStreakStore';
import { buildPlannerWeek, currentWeekStartKey } from '@/lib/planner/week';
import { cn } from '@/utils/cn';

/**
 * 首页的本周计划概况：与 /planner 用同一套计算逻辑，只读展示进度，
 * 整块可点击进入规划页。
 */
export function WeeklyPlanCard() {
  const tasks = usePlannerStore((state) => state.tasks);
  const attempts = useQuizStore((state) => state.attempts);
  const mastery = useQuizStore((state) => state.mastery);
  const checkInDates = useStreakStore((state) => state.checkInDates);
  const jobProgress = useCampusJobStore((state) => state.jobProgress);

  const now = useMemo(() => new Date(), []);
  const weekStart = currentWeekStartKey(now);

  const jobHistory = useMemo(
    () =>
      Object.entries(jobProgress).flatMap(([jobId, progress]) =>
        (progress?.statusHistory ?? []).map((entry) => ({
          jobId,
          status: String(entry.status),
          at: entry.at,
        }))
      ),
    [jobProgress]
  );

  const weekTasks = useMemo(
    () => tasks.filter((task) => task.weekStart === weekStart),
    [tasks, weekStart]
  );

  const view = useMemo(
    () =>
      buildPlannerWeek({
        tasks: weekTasks,
        attempts,
        jobHistory,
        mastery,
        checkInDates,
        now,
      }),
    [weekTasks, attempts, jobHistory, mastery, checkInDates, now]
  );

  const percent = Math.round(view.progress * 100);
  const today = view.days.find((day) => day.isToday) ?? view.days[0];
  const todayTotal = today?.tasks.length ?? 0;
  const todayDone = today?.doneTaskCount ?? 0;

  return (
    <Link
      to="/planner"
      aria-label="打开本周规划"
      className="surface-panel group flex flex-col gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lg sm:flex-row sm:items-center sm:gap-6"
    >
      <div className="flex items-center gap-3 sm:w-44 sm:shrink-0">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1CB0F6]/15 text-[#1CB0F6]">
          <CalendarDays size={22} strokeWidth={2.5} />
        </span>
        <div className="min-w-0">
          <div className="text-base font-extrabold text-[#3c3c3c]">本周规划</div>
          <div className="text-xs font-bold text-[#afafaf]">
            {view.rangeLabel} · 周一至周日
          </div>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <span className="text-sm font-extrabold text-[#3c3c3c]">
            计划完成度 {view.doneTaskCount}/{view.taskCount} 条
          </span>
          <span className="text-lg font-extrabold text-[#1CB0F6]">{percent}%</span>
        </div>
        <Progress value={percent} size="sm" />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className={cn('text-xs font-bold', view.taskCount === 0 ? 'text-[#afafaf]' : 'text-[#777777]')}>
            {view.taskCount === 0
              ? '这周还没排计划，点进去加两条'
              : `今天 ${todayDone}/${todayTotal} 条 · 已打卡 ${view.checkedDays} 天`}
          </span>
        </div>
      </div>

      <div className="hidden gap-1 sm:flex sm:w-32 sm:shrink-0">
        {view.days.map((day) => (
          <div key={day.dateKey} className="flex-1">
            <div className="h-8 overflow-hidden rounded-md bg-[#f0f0f0]">
              <div
                className={cn('rounded-md', day.isToday ? 'bg-[#58CC02]' : 'bg-[#8fd14f]')}
                style={{ height: `${Math.max(day.fill * 100, day.tasks.length ? 8 : 0)}%`, marginTop: `${100 - Math.max(day.fill * 100, day.tasks.length ? 8 : 0)}%` }}
              />
            </div>
            <div className={cn('mt-1 text-center text-[10px] font-bold', day.isToday ? 'text-[#58CC02]' : 'text-[#c8c8c8]')}>
              {day.label}
            </div>
          </div>
        ))}
      </div>

      <span className="inline-flex shrink-0 items-center gap-1 text-sm font-extrabold text-[#58CC02]">
        查看计划
        <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}