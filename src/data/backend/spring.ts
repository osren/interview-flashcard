import type { FlashCard } from '@/types';

/**
 * Spring / Spring Boot（后端方向 · 进阶）
 */
export const springCards: FlashCard[] = [
  {
    id: 'backend-spring-01',
    module: 'backend',
    chapterId: 'spring',
    category: 'IoC/DI',
    question: 'IoC 和 DI 的理解',
    answer: '',
    tags: ['Spring', 'IoC'],
    status: 'unvisited',
    difficulty: 'easy',
  },
  {
    id: 'backend-spring-02',
    module: 'backend',
    chapterId: 'spring',
    category: 'Bean 生命周期',
    question: 'Spring Bean 的生命周期',
    answer:
      '- 实例化 → 属性填充（依赖注入）→  Aware 接口回调 → BeanPostProcessor 前置 → 初始化（@PostConstruct / InitializingBean / init-method）→ BeanPostProcessor 后置 → 就绪使用 → 销毁（@PreDestroy / DisposableBean）。\n' +
      '- 面试可按「实例化、属性赋值、初始化、销毁」四段串讲，BeanPostProcessor 贯穿前后置处理。',
    tags: ['Spring', 'Bean', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-spring-03',
    module: 'backend',
    chapterId: 'spring',
    category: 'AOP',
    question: 'AOP 原理与动态代理（JDK 代理 / CGLIB）',
    answer:
      '- AOP 在不修改源码的情况下横切增强（日志、事务、权限等），基于代理模式。\n' +
      '- 目标类实现接口：默认用 JDK 动态代理（基于接口）；未实现接口：用 CGLIB 子类代理。\n' +
      '- 切面由切点（Pointcut）+ 通知（Advice）组成，运行时织入代理对象。',
    tags: ['Spring', 'AOP', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-spring-04',
    module: 'backend',
    chapterId: 'spring',
    category: '事务',
    question: 'Spring 事务传播机制',
    answer:
      '- 常用：REQUIRED（默认，有事务加入，无则新建）、REQUIRES_NEW（挂起当前事务新建独立事务）、NESTED（嵌套子事务）。\n' +
      '- 其他：SUPPORTS、NOT_SUPPORTED、MANDATORY、NEVER。\n' +
      '- 传播行为决定方法被调用时事务的加入/新建/挂起策略。',
    tags: ['Spring', '事务', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-spring-05',
    module: 'backend',
    chapterId: 'spring',
    category: '事务',
    question: 'Spring 事务在哪些场景下会失效',
    answer: '',
    tags: ['Spring', '事务'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-spring-06',
    module: 'backend',
    chapterId: 'spring',
    category: 'Bean 依赖',
    question: '循环依赖与三级缓存的解决思路',
    answer: '',
    tags: ['Spring', '循环依赖', '困难'],
    status: 'unvisited',
    difficulty: 'hard',
  },
  {
    id: 'backend-spring-07',
    module: 'backend',
    chapterId: 'spring',
    category: '自动配置',
    question: 'Spring Boot 自动配置原理',
    answer: '',
    tags: ['Spring Boot', '自动配置'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-spring-08',
    module: 'backend',
    chapterId: 'spring',
    category: '注解',
    question: '@Component / @Service / @Repository / @Controller 的区别',
    answer: '',
    tags: ['Spring', '注解'],
    status: 'unvisited',
    difficulty: 'easy',
  },
];
