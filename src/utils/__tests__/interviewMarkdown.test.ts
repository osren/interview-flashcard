import { describe, expect, it } from 'vitest';

import { findRelatedHeading, insertAiAnswer } from '../interviewMarkdown';

const DOC = `# 途虎养车 · 全栈开发

## 一、面试概览

- 面试岗位：全栈开发工程师

## 二、面试问答

### 1. 说说你对闭包的理解

闭包是函数和其词法环境的组合。

#### 1) 核心要点
- 变量不会被回收

### 2. 为什么无限递归会导致栈溢出

每次调用都会压栈，超过栈空间上限就溢出。

## 三、复盘与改进

- 需要补充的知识：
`;

describe('findRelatedHeading', () => {
  it('命中题干最接近的标题', () => {
    const heading = findRelatedHeading(DOC, '为什么无限递归会导致栈溢出？');
    expect(heading?.title).toBe('2. 为什么无限递归会导致栈溢出');
  });

  it('问得完全不相关时返回 null', () => {
    expect(findRelatedHeading(DOC, 'MySQL 索引下推是什么')).toBeNull();
  });

  it('问题在原题基础上多问一句也能命中', () => {
    const heading = findRelatedHeading(DOC, '无限递归为什么会导致栈溢出？V8 里怎么检测到的');
    expect(heading?.title).toBe('2. 为什么无限递归会导致栈溢出');
  });
});

describe('insertAiAnswer', () => {
  it('插到匹配题目的小节末尾，不打断后面的标题', () => {
    const result = insertAiAnswer(DOC, '为什么无限递归会导致栈溢出', '因为调用栈帧不断堆积。');

    expect(result.anchorTitle).toBe('2. 为什么无限递归会导致栈溢出');
    expect(result.headingLevel).toBe(4);
    expect(result.markdown).toContain(
      '每次调用都会压栈，超过栈空间上限就溢出。\n\n#### 追问：为什么无限递归会导致栈溢出\n\n因为调用栈帧不断堆积。'
    );
    // 新内容必须落在「三、复盘与改进」之前
    expect(result.markdown.indexOf('追问：')).toBeLessThan(result.markdown.indexOf('## 三、复盘与改进'));
    expect(result.markdown.endsWith('\n')).toBe(true);
  });

  it('匹配不到题目时收进文末「补充问答（AI）」', () => {
    const result = insertAiAnswer(DOC, 'MySQL 索引下推是什么', '把过滤条件下推到存储引擎层。');

    expect(result.anchorTitle).toBeNull();
    expect(result.markdown).toContain('## 补充问答（AI）');
    expect(result.markdown).toContain('### MySQL 索引下推是什么');
    expect(result.markdown.trimEnd().endsWith('把过滤条件下推到存储引擎层。')).toBe(true);
  });

  it('已有「补充问答（AI）」时追加到该节末尾而不是新开一节', () => {
    const once = insertAiAnswer(DOC, 'MySQL 索引下推是什么', '第一段回答。').markdown;
    const twice = insertAiAnswer(once, 'React 的 fiber 是什么', '第二段回答。').markdown;

    expect(twice.match(/## 补充问答（AI）/g)).toHaveLength(1);
    expect(twice).toContain('### React 的 fiber 是什么');
  });

  it('代码块里的 # 不当成标题', () => {
    const doc = `# 标题\n\n## 二、面试问答\n\n### 1. 手写防抖\n\n\`\`\`js\n# 这是注释\nfunction debounce() {}\n\`\`\`\n\n## 三、复盘\n`;
    const result = insertAiAnswer(doc, '手写防抖', '用一个定时器收集调用。');

    expect(result.anchorTitle).toBe('1. 手写防抖');
    expect(result.markdown).toContain('function debounce() {}\n\`\`\`\n\n#### 追问：手写防抖');
  });

  it('没有任何标题时直接追加到文末', () => {
    const result = insertAiAnswer('随便记的一点东西', '继续追问', '回答正文');
    expect(result.markdown).toContain('## 补充问答（AI）');
    expect(result.markdown.startsWith('随便记的一点东西')).toBe(true);
  });

  it('问题或回答为空时原样返回', () => {
    const result = insertAiAnswer(DOC, '   ', '回答');
    expect(result.markdown).toBe(DOC);
  });

  it('AI 答案自带标题时降级处理，不新增题目层级', () => {
    const answer = `## 为什么无限递归会导致栈溢出？\n\n### 1. 根本原因\n\n栈帧只进不出。\n\n### 2. 运行时检测\n\n栈指针越界触发保护页。`;
    const result = insertAiAnswer(DOC, '为什么无限递归会导致栈溢出', answer);

    // 开头的复述标题被丢掉，数字小标题降成 H4，正文里不再出现新的 ### 题目
    expect(result.markdown).not.toContain('## 为什么无限递归会导致栈溢出？');
    expect(result.markdown).toContain('#### 1) 根本原因');
    expect(result.markdown).toContain('#### 2) 运行时检测');
    const inserted = result.markdown.slice(result.markdown.indexOf('#### 追问：'));
    expect(inserted).not.toMatch(/^###\s+\d+\./m);
  });
});