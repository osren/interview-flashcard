import type { FlashCard } from '@/types';

/**
 * MySQL 数据库（后端方向 · 进阶）
 */
export const mysqlCards: FlashCard[] = [
  {
    id: 'backend-mysql-01',
    module: 'backend',
    chapterId: 'mysql',
    category: '索引',
    question: '索引为什么使用 B+ 树而不是 B 树 / 哈希 / 二叉树',
    answer:
      '- B+ 树：非叶子节点不存数据，扇出更大、树更矮，磁盘 IO 更少；叶子节点用链表相连，范围查询友好。\n' +
      '- B 树：节点存数据，单次查找可能命中，但范围查询需中序遍历、树更高。\n' +
      '- 哈希：等值查询快，但不支持范围与排序。\n' +
      '- 二叉树：数据量大时树过高，IO 次数多。',
    tags: ['MySQL', '索引', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-mysql-02',
    module: 'backend',
    chapterId: 'mysql',
    category: '索引',
    question: '聚簇索引与二级索引、回表',
    answer:
      '- 聚簇索引：叶子节点直接存整行数据（主键索引），一张表只有一个。\n' +
      '- 二级索引（辅助索引）：叶子节点存主键值；查到主键后再回聚簇索引取整行，即「回表」。\n' +
      '- 覆盖索引：查询列都在二级索引中，无需回表。',
    tags: ['MySQL', '索引', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-mysql-03',
    module: 'backend',
    chapterId: 'mysql',
    category: '事务',
    question: '事务隔离级别与 MVCC 原理',
    answer:
      '- 隔离级别：读未提交、读已提交（RC）、可重复读（RR，MySQL 默认）、串行化。\n' +
      '- MVCC：通过隐藏列（trx_id、roll_pointer）+ undo log 版本链 + ReadView 实现快照读，避免加锁读。\n' +
      '- RC 每次语句生成 ReadView；RR 事务首次快照读生成 ReadView 并复用。',
    tags: ['MySQL', '事务', 'MVCC', '高频'],
    status: 'unvisited',
    difficulty: 'hard',
  },
  {
    id: 'backend-mysql-04',
    module: 'backend',
    chapterId: 'mysql',
    category: '事务',
    question: '脏读、不可重复读、幻读的区别',
    answer: '',
    tags: ['MySQL', '事务'],
    status: 'unvisited',
    difficulty: 'easy',
  },
  {
    id: 'backend-mysql-05',
    module: 'backend',
    chapterId: 'mysql',
    category: '锁',
    question: '行锁、表锁、间隙锁与临键锁',
    answer: '',
    tags: ['MySQL', '锁'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-mysql-06',
    module: 'backend',
    chapterId: 'mysql',
    category: '性能优化',
    question: '慢查询如何排查？explain 关注哪些字段',
    answer: '',
    tags: ['MySQL', '优化'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-mysql-07',
    module: 'backend',
    chapterId: 'mysql',
    category: '索引',
    question: '最左前缀原则与索引失效场景',
    answer: '',
    tags: ['MySQL', '索引'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-mysql-08',
    module: 'backend',
    chapterId: 'mysql',
    category: '日志',
    question: 'redo log、undo log、binlog 的作用',
    answer: '',
    tags: ['MySQL', '日志'],
    status: 'unvisited',
    difficulty: 'hard',
  },
];
