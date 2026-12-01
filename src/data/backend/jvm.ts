import type { FlashCard } from '@/types';

/**
 * JVM 与内存（后端方向 · 进阶 / 困难）
 */
export const jvmCards: FlashCard[] = [
  {
    id: 'backend-jvm-01',
    module: 'backend',
    chapterId: 'jvm',
    category: '内存区域',
    question: 'JVM 运行时内存区域划分',
    answer:
      '- 堆：对象实例与数组，垃圾回收主要区域，线程共享。\n' +
      '- 方法区（元空间）：类元信息、常量、静态变量，线程共享。\n' +
      '- 虚拟机栈：栈帧（局部变量表、操作数栈、动态链接、返回地址），线程私有。\n' +
      '- 本地方法栈：为 Native 方法服务，线程私有。\n' +
      '- 程序计数器：记录当前线程执行字节码行号，线程私有。',
    tags: ['JVM', '内存', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-jvm-02',
    module: 'backend',
    chapterId: 'jvm',
    category: '类加载',
    question: '类加载机制与双亲委派模型',
    answer:
      '- 加载 → 验证 → 准备 → 解析 → 初始化 → 使用 → 卸载。\n' +
      '- 双亲委派：类加载请求先委托父加载器，父加载不到再自己加载；避免核心类被篡改、保证基础类型一致。\n' +
      '- 层级：启动类加载器（Bootstrap）→ 扩展类加载器（Extension）→ 应用类加载器（Application）。\n' +
      '- 打破委派：JDBC SPI、Tomcat 隔离 Webapp 类加载器、OSGi 等场景。',
    tags: ['JVM', '类加载', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-jvm-03',
    module: 'backend',
    chapterId: 'jvm',
    category: '垃圾回收',
    question: '如何判断对象可以被回收？可达性分析与 GC Roots',
    answer: '',
    tags: ['JVM', 'GC'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-jvm-04',
    module: 'backend',
    chapterId: 'jvm',
    category: '垃圾回收',
    question: '常见垃圾回收算法：标记-清除 / 复制 / 标记-整理',
    answer: '',
    tags: ['JVM', 'GC 算法'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-jvm-05',
    module: 'backend',
    chapterId: 'jvm',
    category: '垃圾回收',
    question: 'CMS 与 G1 收集器的区别',
    answer: '',
    tags: ['JVM', '收集器'],
    status: 'unvisited',
    difficulty: 'hard',
  },
  {
    id: 'backend-jvm-06',
    module: 'backend',
    chapterId: 'jvm',
    category: '对象内存',
    question: '对象创建过程与内存分配方式',
    answer: '',
    tags: ['JVM', '对象'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-jvm-07',
    module: 'backend',
    chapterId: 'jvm',
    category: '内存模型',
    question: 'JMM 与 happens-before 规则',
    answer: '',
    tags: ['JVM', 'JMM', '并发'],
    status: 'unvisited',
    difficulty: 'hard',
  },
  {
    id: 'backend-jvm-08',
    module: 'backend',
    chapterId: 'jvm',
    category: '调优',
    question: '常见 JVM 调优参数（堆、元空间、GC 日志）',
    answer: '',
    tags: ['JVM', '调优'],
    status: 'unvisited',
    difficulty: 'medium',
  },
];
