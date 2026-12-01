import { useEffect, useState } from 'react';
import { Server } from 'lucide-react';
import { PageShell, SectionHeader, ChapterCard } from '@/components/ui';
import { useCardStore } from '@/store';
import { isRemembered, resolveCardStatus } from '@/utils/cardStatus';
import { backendChapters, loadBackendChapterCards } from '@/data/backend';
import type { FlashCard } from '@/types';

export function BackendIndex() {
  const cardStatuses = useCardStore((state) => state.cardStatuses);
  const customCards = useCardStore((state) => state.customCards);
  const [cardsByChapter, setCardsByChapter] = useState<Record<string, FlashCard[]>>({});

  useEffect(() => {
    let cancelled = false;
    void Promise.all(
      backendChapters.map(async (chapter) => {
        const cards = await loadBackendChapterCards(chapter.id);
        return [chapter.id, cards] as const;
      })
    ).then((entries) => {
      if (cancelled) return;
      setCardsByChapter(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <PageShell>
      <SectionHeader
        icon={<Server size={24} className="text-white" strokeWidth={2.5} />}
        title="后端专项 · Java 栈"
        description="Java 基础、JVM、并发、Spring、MySQL、Redis、中间件与分布式"
      />

      <div className="grid gap-4">
        {backendChapters.map((chapter, index) => {
          const loaded = cardsByChapter[chapter.id] ?? [];
          const chapterCards = [
            ...loaded,
            ...customCards.filter((card) => card.module === 'backend' && card.chapterId === chapter.id),
          ];
          const remembered = chapterCards.filter((card) =>
            isRemembered(resolveCardStatus(card.id, cardStatuses, card.status))
          ).length;
          return (
            <ChapterCard
              key={chapter.id}
              to={`/backend/${chapter.id}`}
              title={chapter.title}
              description={chapter.description}
              icon={<span>{chapter.icon}</span>}
              cardCount={chapterCards.length || chapter.cardCount}
              rememberedCount={remembered}
              index={index}
            />
          );
        })}
      </div>
    </PageShell>
  );
}
