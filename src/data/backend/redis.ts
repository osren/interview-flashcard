import type { FlashCard } from '@/types';

/**
 * Redis 缓存（后端方向 · 进阶）
 */
export const redisCards: FlashCard[] = [
  {
    id: 'backend-redis-01',
    module: 'backend',
    chapterId: 'redis',
    category: '数据结构',
    question: 'Redis 常见数据结构及使用场景',
    answer: '',
    tags: ['Redis', '数据结构'],
    status: 'unvisited',
    difficulty: 'easy',
  },
  {
    id: 'backend-redis-02',
    module: 'backend',
    chapterId: 'redis',
    category: '缓存问题',
    question: '缓存穿透、击穿、雪崩的区别与解决方案',
    answer:
      '- 穿透：查询不存在的数据，请求直达数据库。方案：缓存空值、布隆过滤器。\n' +
      '- 击穿：热点 key 过期瞬间大量请求打到数据库。方案：互斥锁重建、热点 key 逻辑不过期。\n' +
      '- 雪崩：大量 key 同时过期或 Redis 宕机，数据库承压。方案：过期时间加随机值、多级缓存、集群高可用、限流降级。',
    tags: ['Redis', '缓存', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-redis-03',
    module: 'backend',
    chapterId: 'redis',
    category: '一致性',
    question: '缓存与数据库如何保证一致性',
    answer: '',
    tags: ['Redis', '一致性'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-redis-04',
    module: 'backend',
    chapterId: 'redis',
    category: '持久化',
    question: 'RDB 与 AOF 持久化的区别',
    answer: '',
    tags: ['Redis', '持久化'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-redis-05',
    module: 'backend',
    chapterId: 'redis',
    category: '分布式锁',
    question: '基于 Redis 的分布式锁如何实现？Redisson 解决了什么',
    answer: '',
    tags: ['Redis', '分布式锁'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-redis-06',
    module: 'backend',
    chapterId: 'redis',
    category: '过期策略',
    question: 'Redis 的过期淘汰策略与内存淘汰策略',
    answer: '',
    tags: ['Redis', '淘汰策略'],
    status: 'unvisited',
    difficulty: 'medium',
  },
];
