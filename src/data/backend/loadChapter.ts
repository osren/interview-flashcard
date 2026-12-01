import type { FlashCard } from '@/types';

type ChapterLoader = () => Promise<FlashCard[]>;

const chapterLoaders: Record<string, ChapterLoader> = {
  'java-basic': () => import('./java-basic').then((m) => m.javaBasicCards),
  jvm: () => import('./jvm').then((m) => m.jvmCards),
  concurrency: () => import('./concurrency').then((m) => m.concurrencyCards),
  spring: () => import('./spring').then((m) => m.springCards),
  mysql: () => import('./mysql').then((m) => m.mysqlCards),
  redis: () => import('./redis').then((m) => m.redisCards),
  distributed: () => import('./distributed').then((m) => m.distributedCards),
};

const cache = new Map<string, FlashCard[]>();
const inflight = new Map<string, Promise<FlashCard[]>>();

export async function loadBackendChapterCards(chapterId: string): Promise<FlashCard[]> {
  const cached = cache.get(chapterId);
  if (cached) return cached;

  const existing = inflight.get(chapterId);
  if (existing) return existing;

  const loader = chapterLoaders[chapterId];
  if (!loader) return [];

  const promise = loader().then((cards) => {
    cache.set(chapterId, cards);
    inflight.delete(chapterId);
    return cards;
  });
  inflight.set(chapterId, promise);
  return promise;
}

export async function loadAllBackendCards(): Promise<FlashCard[]> {
  const ids = Object.keys(chapterLoaders);
  const groups = await Promise.all(ids.map((id) => loadBackendChapterCards(id)));
  return groups.flat();
}

export function getBackendChapterLoaderIds(): string[] {
  return Object.keys(chapterLoaders);
}
