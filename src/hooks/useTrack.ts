import { useEffect, useState } from 'react';
import type { TrackType } from '@/types';

const TRACK_KEY = 'if-track';

const TRACKS: TrackType[] = ['frontend', 'backend', 'fullstack', 'llm'];

function readTrack(): TrackType {
  try {
    const value = localStorage.getItem(TRACK_KEY);
    if (value && (TRACKS as string[]).includes(value)) return value as TrackType;
  } catch {
    // localStorage 不可用时回退默认方向
  }
  return 'frontend';
}

/** 当前学习方向选择，持久化到 localStorage，下次进入沿用。 */
export function useTrack() {
  const [track, setTrack] = useState<TrackType>(readTrack);

  useEffect(() => {
    try {
      localStorage.setItem(TRACK_KEY, track);
    } catch {
      // ignore
    }
  }, [track]);

  return { track, setTrack };
}

export const TRACK_OPTIONS: { id: TrackType; label: string; hint: string }[] = [
  { id: 'frontend', label: '前端', hint: 'JS / TS / React / Vue / 浏览器' },
  { id: 'backend', label: '后端', hint: 'Java · Spring · MySQL · Redis' },
  { id: 'fullstack', label: '全栈', hint: '前端 + 后端' },
  { id: 'llm', label: '大模型', hint: 'AI 开发手册' },
];
