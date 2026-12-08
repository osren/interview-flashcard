import { useEffect } from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';
import { usePomodoroStore } from '@/store';
import { cn } from '@/utils/cn';

function TomatoStem({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2C10.5 4 10 6 10 7c-2 0-4 2-4 4 0 3 2 5 4 7 1 1 2 2 2 4h4c0-2 1-3 2-4 2-2 4-4 4-7 0-2-2-4-4-4 0-1-.5-3-2-5z" />
    </svg>
  );
}

interface SidebarPomodoroProps {
  compact?: boolean;
  /** 矮屏紧凑模式：压成单行（时间 + 控制按钮），给导航腾出高度 */
  dense?: boolean;
}

/**
 * 侧边栏内嵌番茄钟：常驻在侧边栏底部，复用全局计时 store，
 * 支持开始 / 暂停 / 继续 / 重置 / 取消，并展示已完成个数。
 */
export function SidebarPomodoro({ compact = false, dense = false }: SidebarPomodoroProps) {
  const {
    timeLeft,
    isRunning,
    isBreak,
    isSessionActive,
    completedCount,
    start,
    pause,
    cancel,
    restart,
    tick,
  } = usePomodoroStore();

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [isRunning, tick]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const timeText = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const handleMainClick = () => {
    if (!isSessionActive) {
      start();
      return;
    }
    if (isRunning) {
      pause();
    } else {
      start();
    }
  };

  if (compact) {
    return (
      <div className="flex flex-col items-center gap-1.5 px-2 pb-2">
        <button
          type="button"
          onClick={handleMainClick}
          title={
            isSessionActive
              ? isRunning
                ? '暂停番茄钟'
                : '继续番茄钟'
              : '开始专注'
          }
          aria-label={
            isSessionActive
              ? isRunning
                ? '暂停番茄钟'
                : '继续番茄钟'
              : '开始番茄钟'
          }
          className={cn(
            'relative flex h-11 w-11 items-center justify-center rounded-full shadow-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#58CC02] focus-visible:ring-offset-2',
            isBreak
              ? 'bg-gradient-to-br from-emerald-400 to-emerald-600'
              : 'bg-gradient-to-br from-red-400 to-red-600'
          )}
        >
          <TomatoStem className="absolute -top-1 text-emerald-600" />
          <span className="font-mono text-xs font-bold text-white tabular-nums">
            {String(minutes).padStart(2, '0')}
          </span>
        </button>
        {completedCount > 0 && (
          <span className="flex items-center gap-0.5 text-[11px] font-extrabold text-[#ef4444] tabular-nums">
            🍅 {completedCount}
          </span>
        )}
      </div>
    );
  }

  if (dense) {
    const iconButton =
      'flex h-6 w-6 items-center justify-center rounded-lg transition-colors';
    return (
      <div className="px-2 pt-1 pb-1">
        <div className="flex items-center gap-1.5 rounded-lg border border-[#e5e5e5] bg-[#fafafa] px-1.5 py-0.5">
          <span
            className={cn(
              'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full',
              isBreak
                ? 'bg-gradient-to-br from-emerald-400 to-emerald-600'
                : 'bg-gradient-to-br from-red-400 to-red-600'
            )}
            title={isBreak ? '休息中' : '专注中'}
          >
            <TomatoStem className="text-white" />
          </span>
          <span className="font-mono text-sm font-bold leading-none text-[#3c3c3c] tabular-nums">
            {timeText}
          </span>
          {completedCount > 0 && (
            <span
              className="text-[10px] font-extrabold text-[#ef4444] tabular-nums"
              title={`已完成 ${completedCount} 个番茄钟`}
            >
              🍅{completedCount}
            </span>
          )}
          <div className="ml-auto flex items-center gap-0.5">
            <button
              type="button"
              onClick={handleMainClick}
              className={cn(
                iconButton,
                'bg-[#58CC02] text-white hover:bg-[#46A302]'
              )}
              title={
                isSessionActive ? (isRunning ? '暂停番茄钟' : '继续番茄钟') : '开始专注'
              }
              aria-label={
                isSessionActive ? (isRunning ? '暂停番茄钟' : '继续番茄钟') : '开始番茄钟'
              }
            >
              {isSessionActive && isRunning ? <Pause size={13} /> : <Play size={13} />}
            </button>
            {isSessionActive && (
              <>
                <button
                  type="button"
                  onClick={restart}
                  className={cn(iconButton, 'text-[#777777] hover:bg-[#f0f0f0]')}
                  title="重置并重新计时"
                  aria-label="重置番茄钟"
                >
                  <RotateCcw size={12} />
                </button>
                <button
                  type="button"
                  onClick={cancel}
                  className={cn(iconButton, 'text-[#FF4B4B] hover:bg-[#fff0f0]')}
                  title="取消番茄钟"
                  aria-label="取消番茄钟"
                >
                  <X size={12} />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-3 pb-2">
      <div className="rounded-xl border border-[#e5e5e5] bg-[#fafafa] p-3">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full shadow-sm',
              isBreak
                ? 'bg-gradient-to-br from-emerald-400 to-emerald-600'
                : 'bg-gradient-to-br from-red-400 to-red-600'
            )}
          >
            <TomatoStem className="text-white" />
          </span>
          <div className="min-w-0 flex-1">
            <div
              className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-extrabold',
                isBreak ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
              )}
            >
              {isBreak ? '休息' : '专注'}
              {isSessionActive && !isRunning && ' · 已暂停'}
            </div>
            <div className="mt-0.5 font-mono text-lg font-bold leading-none text-[#3c3c3c] tabular-nums">
              {timeText}
            </div>
          </div>
          {completedCount > 0 && (
            <span
              className="flex flex-shrink-0 items-center gap-0.5 text-xs font-extrabold text-[#ef4444] tabular-nums"
              title={`已完成 ${completedCount} 个番茄钟`}
            >
              🍅 {completedCount}
            </span>
          )}
        </div>

        {isSessionActive ? (
          <div className="mt-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={isRunning ? pause : start}
              className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#58CC02] px-2 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#46A302]"
              title={isRunning ? '暂停' : '继续'}
            >
              {isRunning ? <Pause size={13} /> : <Play size={13} />}
              {isRunning ? '暂停' : '继续'}
            </button>
            <button
              type="button"
              onClick={restart}
              className="flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-[#777777] hover:bg-[#f0f0f0] transition-colors"
              title="重置并重新计时"
            >
              <RotateCcw size={13} />
              重置
            </button>
            <button
              type="button"
              onClick={cancel}
              className="flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-[#FF4B4B] hover:bg-[#fff0f0] transition-colors"
              title="取消番茄钟"
            >
              <X size={13} />
              取消
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={start}
            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#58CC02] px-2 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#46A302]"
          >
            <Play size={14} />
            开始专注
          </button>
        )}
      </div>
    </div>
  );
}
