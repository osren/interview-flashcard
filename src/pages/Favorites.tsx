import { useState, useMemo, useEffect } from 'react';
import { Heart, ChevronLeft, ChevronRight, X, BookOpen, Briefcase, Code, Wand, Sparkles, MessageSquare, Github, Rocket, Server } from 'lucide-react';
import { FlashCard as FlashCardComponent } from '@/components/Card';
import { TrendingCard } from '@/components/AI/TrendingCard';
import { ImportExportModal } from '@/components/ImportExportModal';
import { QuizRunner } from '@/components/Quiz/QuizRunner';
import { useCardStore } from '@/store';
import { useQuizStore } from '@/store/useQuizStore';
import { computeMasteryStats, countDueMastery } from '@/lib/quiz/mastery';
import { buildWeeklyReport } from '@/lib/quiz/report';
import { WeeklySummary } from '@/components/Quiz/WeeklySummary';
import { buildReviewQueue } from '@/lib/quiz/round';
import type { RoundMode } from '@/lib/quiz/round';
import { useInterviewStore } from '@/store/useInterviewStore';
import { FlashCard, ModuleType, CardStatus } from '@/types';
import { Badge } from '@/components/ui';
import { getFavorites, FavoriteItem } from '@/utils/favorites';
import { findFirstUnrememberedIndex } from '@/utils/cardStatus';
import type { LucideIcon } from 'lucide-react';
import { useInterviewSync } from '@/hooks/useInterviewSync';
import { useCardStoreHydrated } from '@/hooks/useCardStoreHydrated';

const moduleConfig: Record<ModuleType, { label: string; icon: LucideIcon; color: string }> = {
  core: { label: '前端考点', icon: BookOpen, color: 'bg-blue-500' },
  backend: { label: '后端专项', icon: Server, color: 'bg-amber-500' },
  mpx: { label: 'MPX 专项', icon: Rocket, color: 'bg-indigo-500' },
  projects: { label: '项目复盘', icon: Briefcase, color: 'bg-purple-500' },
  algorithms: { label: '刷题', icon: Code, color: 'bg-green-500' },
  custom: { label: '自定义', icon: Wand, color: 'bg-orange-500' },
  ai: { label: 'AI资讯', icon: Sparkles, color: 'bg-pink-500' },
  interview: { label: '面经', icon: MessageSquare, color: 'bg-cyan-500' },
};

const DEFAULT_MODULE_INFO = { label: '其他', icon: BookOpen, color: 'bg-gray-500' };

function getModuleInfo(module: ModuleType) {
  return moduleConfig[module] ?? DEFAULT_MODULE_INFO;
}

interface ChapterGroup {
  chapterId: string;
  module: ModuleType;
  cards: FlashCard[];
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

export function Favorites() {
  const interviewSync = useInterviewSync();
  const { favorites } = useCardStore();
  const { favoriteQuestions, toggleFavorite: toggleInterviewFavorite } = useInterviewStore();
  const [selectedGroup, setSelectedGroup] = useState<ChapterGroup | null>(null);
  const [selectedInterviewIndex, setSelectedInterviewIndex] = useState<number | null>(null);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [trendingFavorites, setTrendingFavorites] = useState<FavoriteItem[]>([]);
  const [trendingExpanded, setTrendingExpanded] = useState<string | null>(null);
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizMode, setQuizMode] = useState<RoundMode>('mixed');

  // 本地数据都是 localStorage 里的同步快照，水合完成即可渲染；
  // 以前这里固定等 500ms 才显示内容，白白拖慢首屏。
  const cardHydrated = useCardStoreHydrated();
  const [interviewHydrated, setInterviewHydrated] = useState(() =>
    useInterviewStore.persist.hasHydrated()
  );

  useEffect(() => {
    if (useInterviewStore.persist.hasHydrated()) {
      setInterviewHydrated(true);
      return;
    }
    return useInterviewStore.persist.onFinishHydration(() => setInterviewHydrated(true));
  }, []);

  const isLoaded = cardHydrated && interviewHydrated;

  // 加载 Trending 收藏
  useEffect(() => {
    setTrendingFavorites(Object.values(getFavorites()));
  }, []);

  // 刷新 Trending 收藏
  const refreshTrendingFavorites = () => {
    setTrendingFavorites(Object.values(getFavorites()));
  };

  // 将面经收藏转换为 FlashCard 格式
  const interviewFavorites: FlashCard[] = useMemo(() => {
    return favoriteQuestions.map((q) => ({
      id: q.id,
      module: 'interview' as ModuleType,
      chapterId: '面经收藏',
      question: q.question,
      answer: q.answer,
      tags: [],
      status: 'unvisited' as const,
    }));
  }, [favoriteQuestions]);

  // 合并所有收藏
  const allFavorites = useMemo(() => {
    return [...favorites, ...interviewFavorites];
  }, [favorites, interviewFavorites]);

  // 能用来出题的收藏：答案是「一段解释」才值得出选择题，太短的直接跳过。
  // 面经里收藏的题目也要算进来，否则收藏了一堆面经却永远不参与出题。
  const quizPool = useMemo(() => {
    const byId = new Map<string, FlashCard>();
    for (const card of [...favorites, ...interviewFavorites]) {
      if (!byId.has(card.id)) byId.set(card.id, card);
    }
    return [...byId.values()];
  }, [favorites, interviewFavorites]);

  const quizCards = useMemo(
    () => quizPool.filter((card) => card.answer.trim().length >= 20),
    [quizPool]
  );

  // 收藏了但答案还是空的卡片没法判分，出题只能跳过，界面上要说清楚
  const quizSkipped = quizPool.length - quizCards.length;

  const quizMastery = useQuizStore((state) => state.mastery);

  const quizStats = useMemo(
    () => computeMasteryStats(quizCards, quizMastery),
    [quizCards, quizMastery]
  );

  // 页面打开时算一次「今天到期几题」，这就是回来看收藏页的理由
  const dueCount = useMemo(
    () => countDueMastery(quizCards, quizMastery, Date.now()),
    [quizCards, quizMastery]
  );

  const quizItems = useQuizStore((state) => state.items);
  const quizAttempts = useQuizStore((state) => state.attempts);

  // 错题队列每次现算：最近一次作答是错的题
  const reviewQueue = useMemo(
    () => buildReviewQueue({ cards: quizCards, attempts: quizAttempts, mastery: quizMastery }),
    [quizCards, quizAttempts, quizMastery]
  );

  const weeklyReport = useMemo(
    () =>
      buildWeeklyReport({
        cards: quizCards,
        items: quizItems,
        attempts: quizAttempts,
        mastery: quizMastery,
      }),
    [quizCards, quizItems, quizAttempts, quizMastery]
  );

  // 按模块和章节分组（排除面经）
  const groupedFavorites = useMemo(() => {
    const groups: Record<string, ChapterGroup> = {};

    favorites.forEach((card) => {
      const key = `${card.module}-${card.chapterId}`;
      if (!groups[key]) {
        groups[key] = {
          chapterId: card.chapterId,
          module: card.module,
          cards: [],
        };
      }
      groups[key].cards.push(card);
    });

    return Object.values(groups);
  }, [favorites]);

  // 桌面端按模块分组
  const groupedByModule = useMemo(() => {
    const groups: Record<ModuleType, ChapterGroup[]> = {
      core: [],
      backend: [],
      mpx: [],
      projects: [],
      algorithms: [],
      custom: [],
      ai: [],
      interview: [],
    };

    groupedFavorites.forEach((group) => {
      if (groups[group.module]) {
        groups[group.module].push(group);
      }
    });

    return groups;
  }, [groupedFavorites]);

  const handleGroupClick = (group: ChapterGroup) => {
    setSelectedGroup(group);
    const { cardStatuses } = useCardStore.getState();
    setCurrentCardIndex(findFirstUnrememberedIndex(group.cards, cardStatuses));
  };

  /** 从测验结果页回到原卡片 */
  const handleOpenQuizCard = (cardId: string) => {
    setQuizOpen(false);
    const group = groupedFavorites.find((item) => item.cards.some((card) => card.id === cardId));
    if (!group) return;
    setSelectedGroup(group);
    setCurrentCardIndex(Math.max(0, group.cards.findIndex((card) => card.id === cardId)));
  };

  const handleBack = () => {
    setSelectedGroup(null);
    setCurrentCardIndex(0);
  };

  const handleCardChange = (newIndex: number) => {
    if (selectedGroup) {
      const clampedIndex = Math.max(0, Math.min(newIndex, selectedGroup.cards.length - 1));
      setCurrentCardIndex(clampedIndex);
    }
  };

  const handleStatusChange = (status: CardStatus) => {
    if (selectedGroup) {
      const card = selectedGroup.cards[currentCardIndex];
      const { updateCardStatus } = useCardStore.getState();
      updateCardStatus(card.id, status);

      if (currentCardIndex < selectedGroup.cards.length - 1) {
        setTimeout(() => {
          setCurrentCardIndex((prev) => Math.min(prev + 1, selectedGroup.cards.length - 1));
        }, 300);
      }
    }
  };

  const handleRemoveFavorite = () => {
    if (selectedGroup) {
      const card = selectedGroup.cards[currentCardIndex];
      const { toggleFavorite } = useCardStore.getState();
      toggleFavorite(card);

      if (selectedGroup.cards.length <= 1) {
        handleBack();
      } else {
        if (currentCardIndex >= selectedGroup.cards.length - 1) {
          setCurrentCardIndex(Math.max(0, currentCardIndex - 1));
        }
      }
    }
  };

  // 计算导入导出用的卡片
  const modalCards = selectedGroup ? selectedGroup.cards : allFavorites;
  const modalModule = selectedGroup?.module || 'custom';
  const modalChapterId = selectedGroup?.chapterId || 'favorites';

  // 空状态判断 - 本地快照水合完成后就渲染，不再等云端
  if (!isLoaded) {
    return (
      <div className="min-h-screen app-bg flex flex-col items-center justify-center pb-20">
        <Heart size={64} className="text-gray-300 dark:text-gray-600 mb-4" />
        <h2 className="text-xl font-medium text-gray-600 dark:text-gray-300 mb-2">加载中...</h2>
        <p className="text-gray-400 dark:text-gray-500 text-sm">favorites: {favorites.length}, trending: {trendingFavorites.length}</p>
      </div>
    );
  }

  if (allFavorites.length === 0 && trendingFavorites.length === 0) {
    // 本地什么都没有时，云端的快照可能就是唯一的收藏，这时才需要等它回来
    if (interviewSync.status === 'loading' && interviewSync.isLoggedIn) {
      return (
        <div className="min-h-screen app-bg flex flex-col items-center justify-center pb-20">
          <Heart size={64} className="text-gray-300 dark:text-gray-600 mb-4 animate-pulse" />
          <h2 className="text-xl font-medium text-gray-600 dark:text-gray-300 mb-2">正在恢复云端收藏…</h2>
          <p className="text-gray-400 dark:text-gray-500 text-sm">本机还没有收藏快照，正在从云端拉取</p>
        </div>
      );
    }
    return (
      <div className="min-h-screen app-bg flex flex-col items-center justify-center pb-20">
        <Heart size={64} className="text-gray-300 dark:text-gray-600 mb-4" />
        <h2 className="text-xl font-medium text-gray-600 dark:text-gray-300 mb-2">暂无收藏</h2>
        <p className="text-gray-400 dark:text-gray-500 text-sm">在卡片或 GitHub Trending 页面点击红心即可收藏</p>
      </div>
    );
  }

  // 收藏题测验
  if (quizOpen) {
    return (
      <QuizRunner
        cards={quizCards}
        mode={quizMode}
        onExit={() => setQuizOpen(false)}
        onOpenCard={handleOpenQuizCard}
      />
    );
  }

  // 显示面经卡片详情
  if (selectedInterviewIndex !== null) {
    const currentCard = interviewFavorites[selectedInterviewIndex];
    const handleInterviewStatusChange = (_status: CardStatus) => {
      if (selectedInterviewIndex < interviewFavorites.length - 1) {
        setTimeout(() => {
          setSelectedInterviewIndex((prev) => Math.min(interviewFavorites.length - 1, (prev ?? 0) + 1));
        }, 300);
      }
    };

    const handleInterviewRemove = () => {
      const question = favoriteQuestions[selectedInterviewIndex];
      toggleInterviewFavorite(question);
      if (interviewFavorites.length <= 1) {
        setSelectedInterviewIndex(null);
        setCurrentCardIndex(0);
      } else {
        if (selectedInterviewIndex >= interviewFavorites.length - 1) {
          setSelectedInterviewIndex(Math.max(0, selectedInterviewIndex - 1));
        }
      }
    };

    return (
      <div className="min-h-screen app-bg flex flex-col pb-20 md:pb-8">
        <div className="flex-shrink-0 bg-surface-elevated/95 border-b border-surface-border">
          <div className="max-w-md mx-auto px-4 py-3">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setSelectedInterviewIndex(null)}
                className="flex items-center gap-1 text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-white"
              >
                <ChevronLeft size={20} />
                <span className="text-sm">返回</span>
              </button>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-cyan-500" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-200">面经收藏</span>
                <span className="text-xs text-gray-400 dark:text-gray-500">
                  {selectedInterviewIndex + 1}/{interviewFavorites.length}
                </span>
              </div>
              <button
                onClick={handleInterviewRemove}
                className="flex items-center gap-1 text-red-500 hover:text-red-600"
              >
                <X size={18} />
                <span className="text-sm">取消</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center px-4 pt-6 sm:pt-8 min-h-0">
          <FlashCardComponent
            card={currentCard}
            onStatusChange={handleInterviewStatusChange}
            currentIndex={selectedInterviewIndex}
            totalCards={interviewFavorites.length}
            onJumpTo={setSelectedInterviewIndex}
            chapterCards={interviewFavorites}
          />
          <div className="flex items-center justify-center gap-8 mt-4">
          <button
            onClick={() => setSelectedInterviewIndex(Math.max(0, selectedInterviewIndex - 1))}
            disabled={selectedInterviewIndex === 0}
            className={cn(
              'p-3 rounded-full transition-colors',
              selectedInterviewIndex === 0
                ? 'bg-gray-100 dark:bg-gray-700 text-gray-300 dark:text-gray-600 cursor-not-allowed'
                : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            )}
          >
            <ChevronLeft size={24} />
          </button>
          <button
            onClick={() => setSelectedInterviewIndex(Math.min(interviewFavorites.length - 1, selectedInterviewIndex + 1))}
            disabled={selectedInterviewIndex === interviewFavorites.length - 1}
            className={cn(
              'p-3 rounded-full transition-colors',
              selectedInterviewIndex === interviewFavorites.length - 1
                ? 'bg-gray-100 dark:bg-gray-700 text-gray-300 dark:text-gray-600 cursor-not-allowed'
                : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            )}
          >
            <ChevronRight size={24} />
          </button>
        </div>
        </div>
      </div>
    );
  }

  // 显示卡片详情
  if (selectedGroup) {
    const currentCard = selectedGroup.cards[currentCardIndex];
    const moduleInfo = getModuleInfo(selectedGroup.module);

    return (
      <div className="min-h-screen app-bg flex flex-col pb-20 md:pb-8">
        <div className="flex-shrink-0 bg-surface-elevated/95 border-b border-surface-border">
          <div className="max-w-md mx-auto px-4 py-3">
            <div className="flex items-center justify-between">
              <button
                onClick={handleBack}
                className="flex items-center gap-1 text-gray-600 dark:text-gray-300 hover:text-gray-800 dark:hover:text-white"
              >
                <ChevronLeft size={20} />
                <span className="text-sm">返回</span>
              </button>
              <div className="flex items-center gap-2">
                <div className={cn('w-2 h-2 rounded-full', moduleInfo.color)} />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-200">{selectedGroup.chapterId}</span>
                <span className="text-xs text-gray-400 dark:text-gray-500">
                  {currentCardIndex + 1}/{selectedGroup.cards.length}
                </span>
              </div>
              <button
                onClick={handleRemoveFavorite}
                className="flex items-center gap-1 text-red-500 hover:text-red-600"
              >
                <X size={18} />
                <span className="text-sm">取消</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center px-4 pt-6 sm:pt-8 min-h-0">
          <FlashCardComponent
            card={currentCard}
            onStatusChange={handleStatusChange}
            currentIndex={currentCardIndex}
            totalCards={selectedGroup.cards.length}
            onJumpTo={handleCardChange}
            chapterCards={selectedGroup.cards}
          />

          <div className="flex items-center justify-center gap-8 mt-4">
          <button
            onClick={() => handleCardChange(currentCardIndex - 1)}
            disabled={currentCardIndex === 0}
            className={cn(
              'p-3 rounded-full transition-colors',
              currentCardIndex === 0
                ? 'bg-gray-100 dark:bg-gray-700 text-gray-300 dark:text-gray-600 cursor-not-allowed'
                : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            )}
          >
            <ChevronLeft size={24} />
          </button>
          <button
            onClick={() => handleCardChange(currentCardIndex + 1)}
            disabled={currentCardIndex === selectedGroup.cards.length - 1}
            className={cn(
              'p-3 rounded-full transition-colors',
              currentCardIndex === selectedGroup.cards.length - 1
                ? 'bg-gray-100 dark:bg-gray-700 text-gray-300 dark:text-gray-600 cursor-not-allowed'
                : 'bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600'
            )}
          >
            <ChevronRight size={24} />
          </button>
        </div>
        </div>
      </div>
    );
  }

  // 显示分组列表
  return (
    <div className="min-h-screen app-bg pb-20 md:pb-8">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="flex items-center gap-2 mb-6">
          <Heart size={24} className="text-red-500 fill-red-500" />
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">我的收藏</h1>
          <Badge variant="secondary">{allFavorites.length}</Badge>
          {interviewSync.isLoggedIn && interviewSync.status === 'loading' && (
            <span className="ml-auto text-[11px] text-gray-400 dark:text-gray-500">正在同步云端…</span>
          )}
        </div>

        {quizCards.length > 0 && (
          <button
            onClick={() => {
              setQuizMode('mixed');
              setQuizOpen(true);
            }}
            className={cn(
              'w-full mb-6 flex items-center gap-3 px-4 py-3 rounded-xl border-2 hover:brightness-105 transition-all text-left',
              dueCount > 0
                ? 'border-[#FF9600] bg-[#fff7ed] dark:bg-orange-900/20'
                : 'border-[#58CC02] bg-[#f7fee7] dark:bg-green-900/20'
            )}
          >
            <span
              className={cn(
                'shrink-0 w-9 h-9 rounded-lg flex items-center justify-center',
                dueCount > 0 ? 'bg-[#FF9600]' : 'bg-[#58CC02]'
              )}
            >
              <Sparkles size={18} className="text-white" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-sm font-black text-gray-900 dark:text-white">
                {dueCount > 0
                  ? `今日到期 ${dueCount} 题 · 开始复习`
                  : `AI 出题 · 抽 ${Math.min(10, quizCards.length)} 题测验`}
              </span>
              <span className="mt-1 flex items-center gap-2">
                <span className="h-1.5 flex-1 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
                  <span
                    className="block h-full rounded-full bg-[#58CC02] transition-all"
                    style={{ width: `${quizStats.ratio}%` }}
                  />
                </span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400 whitespace-nowrap">
                  {quizStats.ratio === 0
                    ? '还没测过'
                    : `掌握度 ${quizStats.ratio}% · 已掌握 ${quizStats.mastered}/${quizStats.total}`}
                </span>
              </span>
            </span>
            <ChevronRight size={18} className={dueCount > 0 ? 'text-[#FF9600]' : 'text-[#58CC02]'} />
          </button>
        )}

        {quizCards.length > 0 && quizSkipped > 0 && (
          <p className="-mt-4 mb-6 text-[11px] text-gray-400 dark:text-gray-500">
            有 {quizSkipped} 张收藏还没有答案要点，暂时不参与出题；补上答案或标记掌握情况后会自动纳入。
          </p>
        )}

        <WeeklySummary report={weeklyReport} onOpenPoint={handleOpenQuizCard} />

        {reviewQueue.length > 0 && (
          <button
            onClick={() => {
              setQuizMode('review');
              setQuizOpen(true);
            }}
            className="w-full mb-6 flex items-center gap-3 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-[#FF4B4B] transition-colors text-left"
          >
            <span className="shrink-0 w-6 h-6 rounded-full bg-[#FF4B4B] text-white text-[11px] font-black flex items-center justify-center">
              {reviewQueue.length}
            </span>
            <span className="flex-1 min-w-0">
              <span className="block text-xs font-bold text-gray-700 dark:text-gray-200">
                错题重练 · 还有 {reviewQueue.length} 道
              </span>
              <span className="block text-[11px] text-gray-400 mt-0.5">
                只练最近答错的题，不掺新题，答对一次就移出
              </span>
            </span>
            <ChevronRight size={16} className="text-gray-400" />
          </button>
        )}

        {/* 面经收藏（如果有） */}
        {interviewFavorites.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <MessageSquare size={18} className="text-gray-500 dark:text-gray-400" />
              <h2 className="font-semibold text-gray-700 dark:text-white">面经收藏</h2>
              <span className="text-sm text-gray-400 dark:text-gray-500">({interviewFavorites.length}道)</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => {
                  const { cardStatuses } = useCardStore.getState();
                  setSelectedInterviewIndex(findFirstUnrememberedIndex(interviewFavorites, cardStatuses));
                }}
                className="flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 hover:border-gray-200 dark:hover:border-gray-600 hover:shadow-md transition-all text-left"
              >
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-cyan-500" />
                  <span className="font-medium text-gray-800 dark:text-gray-100">面经收藏</span>
                </div>
                <span className="text-sm text-gray-400 dark:text-gray-500">{interviewFavorites.length}道</span>
              </button>
            </div>
          </div>
        )}

        {/* GitHub Trending 收藏 */}
        {trendingFavorites.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <Github size={18} className="text-gray-500 dark:text-gray-400" />
              <h2 className="font-semibold text-gray-700 dark:text-white">GitHub Trending</h2>
              <span className="text-sm text-gray-400 dark:text-gray-500">({trendingFavorites.length}个)</span>
            </div>
            <div className="space-y-2">
              {trendingFavorites.map((project) => (
                <TrendingCard
                  key={project.id}
                  project={project}
                  onShowReadme={(p) => setTrendingExpanded(trendingExpanded === p.id ? null : p.id)}
                  isExpanded={trendingExpanded === project.id}
                  readmeSummary={project.note ? { note: project.note } : undefined}
                  onSaveSummary={refreshTrendingFavorites}
                  isFavorite={true}
                  onToggleFavorite={() => {
                    refreshTrendingFavorites();
                    setTrendingExpanded(null);
                  }}
                  showNote={true}
                />
              ))}
            </div>
          </div>
        )}

        {/* 移动端：按章节分组 */}
        <div className="md:hidden space-y-4">
          {groupedFavorites.map((group) => {
            const moduleInfo = getModuleInfo(group.module);
            const Icon = moduleInfo.icon;

            return (
              <div
                key={`${group.module}-${group.chapterId}`}
                className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden"
              >
                <button
                  onClick={() => handleGroupClick(group)}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={cn('w-2 h-2 rounded-full', moduleInfo.color)} />
                    <Icon size={18} className="text-gray-500 dark:text-gray-400" />
                    <span className="font-medium text-gray-800 dark:text-white">{group.chapterId}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-400 dark:text-gray-500">{group.cards.length}张</span>
                    <ChevronRight size={18} className="text-gray-400 dark:text-gray-500" />
                  </div>
                </button>
              </div>
            );
          })}
        </div>

        {/* 桌面端：按模块分组 */}
        <div className="hidden md:block space-y-6">
          {(Object.keys(moduleConfig) as ModuleType[]).map((module) => {
            if (module === 'interview') return null; // 面经已单独展示
            const groups = groupedByModule[module];
            if (groups.length === 0) return null;

            const moduleInfo = moduleConfig[module];
            const Icon = moduleInfo.icon;

            return (
              <div key={module}>
                <div className="flex items-center gap-2 mb-3">
                  <Icon size={18} className="text-gray-500 dark:text-gray-400" />
                  <h2 className="font-semibold text-gray-700 dark:text-white">{moduleInfo.label}</h2>
                  <span className="text-sm text-gray-400 dark:text-gray-500">
                    ({groups.reduce((acc, g) => acc + g.cards.length, 0)}张)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {groups.map((group) => (
                    <button
                      key={`${group.module}-${group.chapterId}`}
                      onClick={() => handleGroupClick(group)}
                      className="flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 hover:border-gray-200 dark:hover:border-gray-600 hover:shadow-md transition-all text-left"
                    >
                      <div className="flex items-center gap-2">
                        <div className={cn('w-2 h-2 rounded-full', moduleInfo.color)} />
                        <span className="font-medium text-gray-800 dark:text-white">{group.chapterId}</span>
                      </div>
                      <span className="text-sm text-gray-400 dark:text-gray-500">{group.cards.length}张</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ImportExportModal
        cards={modalCards}
        module={modalModule}
        chapterId={modalChapterId}
        title="我的收藏"
      />
    </div>
  );
}
