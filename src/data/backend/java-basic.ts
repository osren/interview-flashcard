import type { FlashCard } from '@/types';

/**
 * Java 基础与集合（后端方向 · 入门）
 * 高频题给出答案要点，其余先作为题目清单占位，后续补充答案。
 */
export const javaBasicCards: FlashCard[] = [
  {
    id: 'backend-java-basic-01',
    module: 'backend',
    chapterId: 'java-basic',
    category: 'Java 基础',
    question: '== 和 equals() 的区别',
    answer:
      '- `==`：基本类型比较值；引用类型比较对象内存地址。\n' +
      '- `equals()`：默认（Object）也是比较地址；String、包装类等重写后比较内容。\n' +
      '- 字符串常量池中的字面量用 `==` 可能相等，`new String(...)` 则不相等，内容比较应使用 `equals`。',
    tags: ['Java', '高频'],
    status: 'unvisited',
    difficulty: 'easy',
  },
  {
    id: 'backend-java-basic-02',
    module: 'backend',
    chapterId: 'java-basic',
    category: 'Java 基础',
    question: 'String 为什么设计成不可变？',
    answer:
      '- 底层用 `final char[]`（Java 9+ 为 `byte[]`）存储，类被 final 修饰，不可继承、不可修改字符序列。\n' +
      '- 不可变的好处：可安全存入字符串常量池复用、线程安全、hashCode 可缓存并作为 HashMap key、避免共享引用被意外修改。',
    tags: ['Java', 'String', '高频'],
    status: 'unvisited',
    difficulty: 'easy',
  },
  {
    id: 'backend-java-basic-03',
    module: 'backend',
    chapterId: 'java-basic',
    category: '集合框架',
    question: 'ArrayList 和 LinkedList 的区别',
    answer:
      '- ArrayList：基于数组，随机访问 O(1)，尾部追加快；中间插入/删除需搬移元素，O(n)；扩容约 1.5 倍。\n' +
      '- LinkedList：基于双向链表，头尾插入/删除快 O(1)，随机访问需遍历 O(n)；额外存储前驱后继指针。\n' +
      '- 一般查询多、按索引访问多用 ArrayList；频繁头尾增删才考虑 LinkedList。',
    tags: ['Java', '集合', '高频'],
    status: 'unvisited',
    difficulty: 'easy',
  },
  {
    id: 'backend-java-basic-04',
    module: 'backend',
    chapterId: 'java-basic',
    category: '集合框架',
    question: 'HashMap 的底层结构是怎样的？',
    answer:
      '- JDK 8：数组 + 链表 + 红黑树。数组下标由 `hash(key) & (n-1)` 定位。\n' +
      '- 链表长度 ≥ 8 且数组长度 ≥ 64 时转红黑树；树节点数 ≤ 6 时退化回链表。\n' +
      '- 默认初始容量 16，负载因子 0.75，扩容为 2 倍；key 用 hashCode 扰动减少碰撞。',
    tags: ['Java', 'HashMap', '高频'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-java-basic-05',
    module: 'backend',
    chapterId: 'java-basic',
    category: '集合框架',
    question: 'HashMap 的 put 流程与扩容机制',
    answer:
      '- 计算 key 的 hash（高 16 位异或低 16 位），定位桶下标。\n' +
      '- 桶空则直接放入；否则比较 key（hash + equals），相同则覆盖，不同则挂链表/树。\n' +
      '- 元素数超过 `容量 × 负载因子` 触发扩容，容量翻倍，重新哈希分布。\n' +
      '- 非线程安全；并发写可能导致链表成环/数据丢失，并发场景用 ConcurrentHashMap。',
    tags: ['Java', 'HashMap', '扩容'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-java-basic-06',
    module: 'backend',
    chapterId: 'java-basic',
    category: 'Java 基础',
    question: '什么是泛型擦除？',
    answer: '',
    tags: ['Java', '泛型'],
    status: 'unvisited',
    difficulty: 'medium',
  },
  {
    id: 'backend-java-basic-07',
    module: 'backend',
    chapterId: 'java-basic',
    category: '异常体系',
    question: 'Java 异常体系是怎样的？Checked 与 Unchecked 区别',
    answer: '',
    tags: ['Java', '异常'],
    status: 'unvisited',
    difficulty: 'easy',
  },
  {
    id: 'backend-java-basic-08',
    module: 'backend',
    chapterId: 'java-basic',
    category: 'Java 基础',
    question: 'final、finally、finalize 的区别',
    answer: '',
    tags: ['Java', '关键字'],
    status: 'unvisited',
    difficulty: 'easy',
  },
  {
    id: 'backend-java-basic-09',
    module: 'backend',
    chapterId: 'java-basic',
    category: 'Java 基础',
    question: '接口和抽象类的区别',
    answer: '',
    tags: ['Java', 'OOP'],
    status: 'unvisited',
    difficulty: 'easy',
  },
  {
    id: 'backend-java-basic-10',
    module: 'backend',
    chapterId: 'java-basic',
    category: '集合框架',
    question: 'Integer 缓存池（-128 ~ 127）与自动装箱拆箱',
    answer: '',
    tags: ['Java', '包装类'],
    status: 'unvisited',
    difficulty: 'medium',
  },
];
