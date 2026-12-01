import type { FlashCard } from '@/types';

/**
 * 并发编程（后端方向 · 进阶 / 困难）
 */
export const concurrencyCards: FlashCard[] = [
  {
    id: 'backend-concurrency-01',
    module: 'backend',
    chapterId: 'concurrency',
    category: '线程基础',
    question: '线程的生命周期与状态',
    answer: '',
    tags: ['并发', '线程'],
    status: 'unvisited',
    difficulty: 'easy',
  },
  {
    id: 'backend-concurrency-02',
    module: 'backend',
    chapterId: 'concurrency',
    category: '锁',
    question: 'synchronized 原理与锁升级过程',
    answer:
      '- 基于对象监视器（monitor），修饰方法/代码块；字节码层面为 monitorenter/monitorexit。\n' +
      '- 锁升级：无锁 → 偏向锁 → 轻量级锁（自旋 CAS）→ 重量级锁（操作系统互斥量），不可逆。\n' +
      '- 可重入；阻塞的是竞争失败的线程。',
    tags: ['并发', 'synchronized', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-concurrency-03',
    module: 'backend',
    chapterId: 'concurrency',
    category: '可见性',
    question: 'volatile 的作用：可见性与禁止指令重排',
    answer:
      '- 保证变量的可见性：一个线程修改后立即刷新主存，其他线程读最新值。\n' +
      '- 禁止指令重排序（通过内存屏障），但不保证复合操作的原子性（如 i++）。\n' +
      '- 不能替代锁；需要原子性时仍用 synchronized / Lock / 原子类。',
    tags: ['并发', 'volatile', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-concurrency-04',
    module: 'backend',
    chapterId: 'concurrency',
    category: '并发基础',
    question: 'CAS 原理与 ABA 问题',
    answer: '',
    tags: ['并发', 'CAS'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-concurrency-05',
    module: 'backend',
    chapterId: 'concurrency',
    category: '并发基础',
    question: 'AQS 抽象队列同步器原理',
    answer: '',
    tags: ['并发', 'AQS', 'JUC'],
    status: 'unvisited',
    difficulty: 'hard',
  },
  {
    id: 'backend-concurrency-06',
    module: 'backend',
    chapterId: 'concurrency',
    category: '线程池',
    question: '线程池核心参数与工作流程',
    answer:
      '- 核心参数：corePoolSize、maximumPoolSize、keepAliveTime、workQueue、threadFactory、rejectedHandler。\n' +
      '- 流程：任务到来 → 核心线程未满则创建核心线程；满则入队列；队列满则创建非核心线程；达到最大线程数则执行拒绝策略。\n' +
      '- 常见队列：LinkedBlockingQueue（无界）、ArrayBlockingQueue（有界）、SynchronousQueue（不缓存）。',
    tags: ['并发', '线程池', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-concurrency-07',
    module: 'backend',
    chapterId: 'concurrency',
    category: '线程池',
    question: '线程池的拒绝策略有哪些',
    answer: '',
    tags: ['并发', '线程池'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-concurrency-08',
    module: 'backend',
    chapterId: 'concurrency',
    category: '并发基础',
    question: 'ThreadLocal 原理与内存泄漏风险',
    answer: '',
    tags: ['并发', 'ThreadLocal'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-concurrency-09',
    module: 'backend',
    chapterId: 'concurrency',
    category: 'JUC',
    question: 'CountDownLatch、CyclicBarrier、Semaphore 区别',
    answer: '',
    tags: ['并发', 'JUC'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-concurrency-10',
    module: 'backend',
    chapterId: 'concurrency',
    category: '锁',
    question: '死锁的四个必要条件',
    answer: '',
    tags: ['并发', '死锁'],
    status: 'unvisited',
    difficulty: 'easy',
  },
];
