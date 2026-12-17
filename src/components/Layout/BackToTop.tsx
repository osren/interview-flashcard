import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ChevronUp } from 'lucide-react';

const THRESHOLD = 400;

/**
 * 识别 StudyReader 整页内部滚动主容器。
 * 主容器同时带 app-bg 与 overflow-y-auto；大纲/答案等局部小滚动区不带 app-bg，
 * 不应被当作回顶目标。
 */
function isMainScrollContainer(el: EventTarget | null): el is HTMLElement {
  return (
    el instanceof HTMLElement &&
    el.classList.contains('app-bg') &&
    el.classList.contains('overflow-y-auto')
  );
}

/**
 * 一键回到顶部按钮。
 * 兼容两类滚动：列表/首页等整页 window 滚动，以及章节详情页内部主容器滚动。
 * 滚动超过阈值后在右下角淡入，点击平滑回到顶部；路由切换时重置。
 */
export function BackToTop() {
  const [visible, setVisible] = useState(false);
  const containerRef = useRef<HTMLElement | null>(null);
  const { pathname } = useLocation();

  const syncWindowVisibility = useCallback(() => {
    setVisible((window.scrollY || document.documentElement.scrollTop) > THRESHOLD);
  }, []);

  useEffect(() => {
    const handleScroll = (event: Event) => {
      if (isMainScrollContainer(event.target)) {
        containerRef.current = event.target;
        setVisible(event.target.scrollTop > THRESHOLD);
      } else if (!containerRef.current) {
        // 局部小滚动不改主回顶目标；尚未捕获内部容器时按 window 滚动判断
        syncWindowVisibility();
      }
    };

    window.addEventListener('scroll', handleScroll, true);
    syncWindowVisibility();
    return () => window.removeEventListener('scroll', handleScroll, true);
  }, [syncWindowVisibility]);

  // 路由切换：清空旧容器引用并隐藏按钮，等待新页面滚动事件重新判定
  useEffect(() => {
    containerRef.current = null;
    setVisible(false);
  }, [pathname]);

  const handleClick = () => {
    const container = containerRef.current;
    if (container && document.body.contains(container)) {
      container.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      {visible && (
        <button
          type="button"
          onClick={handleClick}
          aria-label="回到顶部"
          title="回到顶部"
          className="if-pop-in fixed right-4 bottom-5 sm:right-6 sm:bottom-6 z-40 flex h-12 w-12 items-center justify-center rounded-full border-b-4 border-[#46A302] bg-[#58CC02] shadow-lg transition-transform hover:scale-110 active:scale-95 active:translate-y-[2px] sm:h-14 sm:w-14"
        >
          <ChevronUp size={26} strokeWidth={2.5} className="text-white" />
        </button>
      )}
    </>
  );
}
