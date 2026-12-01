import type { Chapter } from '@/types';

/** 后端（Java 栈）章节元数据 —— 同时归属「后端」与「全栈」方向。 */
export const backendChapters: Chapter[] = [
  {
    id: 'java-basic',
    module: 'backend',
    title: 'Java 基础与集合',
    description: '语法、OOP、String、集合框架与包装类等入门考点',
    cardCount: 10,
    icon: '🧩',
    tracks: ['backend', 'fullstack'],
  },
  {
    id: 'jvm',
    module: 'backend',
    title: 'JVM 与内存',
    description: '内存区域、类加载、GC 算法与收集器、JMM 与调优',
    cardCount: 8,
    icon: '🗜️',
    tracks: ['backend', 'fullstack'],
  },
  {
    id: 'concurrency',
    module: 'backend',
    title: '并发编程',
    description: '线程、锁、volatile、CAS/AQS、线程池与 JUC 工具',
    cardCount: 10,
    icon: '⚙️',
    tracks: ['backend', 'fullstack'],
  },
  {
    id: 'spring',
    module: 'backend',
    title: 'Spring 生态',
    description: 'IoC、Bean 生命周期、AOP、事务、循环依赖与自动配置',
    cardCount: 8,
    icon: '🌱',
    tracks: ['backend', 'fullstack'],
  },
  {
    id: 'mysql',
    module: 'backend',
    title: 'MySQL 数据库',
    description: '索引、事务隔离、MVCC、锁、慢查询排查与日志',
    cardCount: 8,
    icon: '🐬',
    tracks: ['backend', 'fullstack'],
  },
  {
    id: 'redis',
    module: 'backend',
    title: 'Redis 缓存',
    description: '数据结构、穿透/击穿/雪崩、一致性、持久化与分布式锁',
    cardCount: 6,
    icon: '🧯',
    tracks: ['backend', 'fullstack'],
  },
  {
    id: 'distributed',
    module: 'backend',
    title: '中间件与分布式',
    description: 'MQ、分布式锁/事务、微服务、网络基础与设计模式',
    cardCount: 8,
    icon: '🌐',
    tracks: ['backend', 'fullstack'],
  },
];

export const BACKEND_TOTAL_CARD_COUNT = backendChapters.reduce((sum, c) => sum + c.cardCount, 0);
