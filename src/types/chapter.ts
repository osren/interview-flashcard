import { FlashCard } from './card';
import { ModuleType } from './card';

/** 学习方向：前端 / 后端 / 全栈 / 大模型 */
export type TrackType = 'frontend' | 'backend' | 'fullstack' | 'llm';

export interface Chapter {
  id: string;
  module: ModuleType;
  title: string;
  description?: string;
  cardCount: number;
  icon?: string;
  /**
   * 该章节归属的学习方向。
   * - frontend / backend：同时出现在对应单方向与全栈（fullstack）视图
   * - 缺省时按 module 推断：core → frontend+fullstack，backend → backend+fullstack
   */
  tracks?: TrackType[];
}

export interface ChapterWithCards extends Chapter {
  cards: FlashCard[];
}
