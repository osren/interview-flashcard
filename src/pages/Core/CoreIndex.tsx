import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Bot } from 'lucide-react';
import { coreChapters, loadCoreChapterCards } from '@/data/core';
import { backendChapters, loadBackendChapterCards } from '@/data/backend';
import { PageShell, SectionHeader, ChapterCard } from '@/components/ui';
import { useCardStore } from '@/store';
import { isRemembered, resolveCardStatus } from '@/utils/cardStatus';
import { useTrack, TRACK_OPTIONS } from '@/hooks/useTrack';
import { cn } from '@/utils/cn';
import type { Chapter, FlashCard, ModuleType } from '@/types';

const PREFIX_BY_MODULE: Record<ModuleType, string> = {
  core: '/core',
  backend: '/backend',
  projects: '/projects',
  algorithms: '',
  custom: '',
  ai: '',
  interview: '',
  mpx: '/mpx',
};

function chapterRemembered(
  chapter: Chapter,
  loaded: FlashCard[],
  customCards: FlashCard[],
  cardStatuses: ReturnType<typeof useCardStore.getState>['cardStatuses']
): { cards: FlashCard[]; remembered: number } {
  const chapterCards = [
    ...loaded,
    ...customCards.filter((card) => card.module === chapter.module && card.chapterId === chapter.id),
  ];
  const remembered = chapterCards.filter((card) =>
    isRemembered(resolveCardStatus(card.id, cardStatuses, card.status))
  ).length;
  return { cards: chapterCards, remembered };
}

export function CoreIndex() {
  const cardStatuses = useCardStore((state) => state.cardStatuses);
  const customCards = useCardStore((state) => state.customCards);
  const { track, setTrack } = useTrack();
  const [cardsByChapter, setCardsByChapter] = useState<Record<string, FlashCard[]>>({});

  useEffect(() => {
    let cancelled = false;
    const tasks: Promise<[string, FlashCard[]]>[] = [
      ...coreChapters.map(
        async (chapter): Promise<[string, FlashCard[]]> => [chapter.id, await loadCoreChapterCards(chapter.id)]
      ),
      ...backendChapters.map(
        async (chapter): Promise<[string, FlashCard[]]> => [chapter.id, await loadBackendChapterCards(chapter.id)]
      ),
    ];
    void Promise.all(tasks).then((entries) => {
      if (cancelled) return;
      setCardsByChapter(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const renderChapter = (chapter: Chapter, index: number) => {
    const loaded = cardsByChapter[chapter.id] ?? [];
    const { cards, remembered } = chapterRemembered(chapter, loaded, customCards, cardStatuses);
    const prefix = PREFIX_BY_MODULE[chapter.module];
    return (
      <ChapterCard
        key={chapter.id}
        to={`${prefix}/${chapter.id}`}
        title={chapter.title}
        description={chapter.description}
        icon={<span>{chapter.icon}</span>}
        cardCount={cards.length || chapter.cardCount}
        rememberedCount={remembered}
        index={index}
      />
    );
  };

  const renderGroup = (chapters: Chapter[], offset = 0) => (
    <div className="grid gap-4">
      {chapters.map((chapter, index) => renderChapter(chapter, index + offset))}
    </div>
  );

  const heading = {
    frontend: '前端基础核心考点',
    backend: '后端专项 · Java 栈',
    fullstack: '全栈 · 前端 + 后端',
    llm: '大模型开发手册',
  }[track];

  const description = {
    frontend: 'JavaScript / TypeScript / React / Vue / 浏览器 / 工程化等前端核心考点',
    backend: 'Java 基础、JVM、并发、Spring、MySQL、Redis、中间件与分布式',
    fullstack: '同时展示前端与后端两个方向的章节，按需选择复习',
    llm: 'RAG / Agent / 框架与 AI 工程化、实战项目与面试八股手册',
  }[track];

  return (
    <PageShell>
      <SectionHeader
        icon={<BookOpen size={24} className="text-white" strokeWidth={2.5} />}
        title={heading}
        description={description}
      />

      {/* 方向切换 */}
      <div className="flex flex-wrap gap-2 mb-6">
        {TRACK_OPTIONS.map((option) => {
          const active = track === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setTrack(option.id)}
              className={cn(
                'rounded-xl border-2 px-4 py-2.5 text-left font-extrabold transition-all',
                active
                  ? 'bg-[#58CC02] text-white border-[#58CC02] border-b-[#46A302]'
                  : 'text-[#777777] border-transparent bg-[#f7f7f7] hover:bg-[#efefef]'
              )}
            >
              <span className="block text-sm">{option.label}</span>
              <span className={cn('block text-[11px] font-semibold', active ? 'text-white/80' : 'text-[#afafaf]')}>
                {option.hint}
              </span>
            </button>
          );
        })}
      </div>

      {track === 'frontend' && renderGroup(coreChapters)}

      {track === 'backend' && renderGroup(backendChapters)}

      {track === 'fullstack' && (
        <div className="space-y-6">
          <div>
            <h2 className="mb-3 text-lg font-extrabold text-[#3c3c3c]">前端</h2>
            {renderGroup(coreChapters)}
          </div>
          <div>
            <h2 className="mb-3 text-lg font-extrabold text-[#3c3c3c]">后端</h2>
            {renderGroup(backendChapters, coreChapters.length)}
          </div>
        </div>
      )}

      {track === 'llm' && (
        <Link to="/llm-handbook" className="block group">
          <div className="surface-card p-5">
            <div className="flex items-center gap-4">
              <div className="flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-white font-extrabold bg-[#CE82FF] border-b-4 group-hover:scale-110 transition-transform">
                <Bot size={24} />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-extrabold text-[#3c3c3c] group-hover:text-[#58CC02] transition-colors">
                  大模型开发手册
                </h2>
                <p className="text-base text-[#777777] mt-1.5 line-clamp-2 font-semibold">
                  RAG、Agent、LangChain 等飞书资源导航，含基础手册、项目实战与面试求职分组
                </p>
              </div>
              <span className="flex-shrink-0 text-[#1CB0F6] font-extrabold text-base group-hover:underline">查看手册 →</span>
            </div>
          </div>
        </Link>
      )}
    </PageShell>
  );
}
