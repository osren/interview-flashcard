import { describe, expect, it } from 'vitest';

import { MPX_CHAPTER_COUNT, MPX_TOTAL_CARD_COUNT } from '@/data/mpx/counts';
import { mpxCards, mpxChapters } from '@/data/mpx/mpx';

// counts.ts 是给首屏用的硬编码数字，这里保证它永远和真实题库一致；
// 一旦题目增删而忘记同步，这条测试会先炸，而不是让首页显示错数字。
describe('mpx counts', () => {
  it('卡片总数与真实题库一致', () => {
    expect(MPX_TOTAL_CARD_COUNT).toBe(mpxCards.length);
  });

  it('章节数与真实题库一致', () => {
    expect(MPX_CHAPTER_COUNT).toBe(mpxChapters.length);
  });
});
