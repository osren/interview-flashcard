import { useEffect, useState } from 'react';

/**
 * 判断当前可视高度是否偏矮（默认 < 820px）。
 * 用于让侧边栏在矮屏上自动切换到紧凑排版，避免整条导航被挤进滚动区。
 */
export function useShortViewport(limit = 820): boolean {
  const query = `(max-height: ${limit - 0.02}px)`;

  const [short, setShort] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(query).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia(query);
    const onChange = (event: MediaQueryListEvent) => setShort(event.matches);
    setShort(mql.matches);
    if (mql.addEventListener) {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    // Safari < 14 兼容
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, [query]);

  return short;
}