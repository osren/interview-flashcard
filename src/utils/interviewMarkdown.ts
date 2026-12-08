import type { InterviewQuestion } from '@/types/interview';

export function questionsToInterviewMarkdown(
  questions: Pick<InterviewQuestion, 'question' | 'answer'>[],
  title: string
) {
  const intro = `# ${title}\n\n## 一、面试问答\n`;
  if (questions.length === 0) return `${intro}\n\n## 二、复盘与改进\n`;

  const entries = questions.map((item, index) => {
    const question = item.question.trim() || `问题 ${index + 1}`;
    const answer = item.answer.trim() || '（暂未记录回答）';
    const normalizedAnswer = normalizeAnswerHeadings(answer);
    return `### ${index + 1}. ${question}\n\n${normalizedAnswer}`;
  });

  return `${intro}\n\n${entries.join('\n\n---\n\n')}\n\n## 二、复盘与改进\n`;
}

export function createInterviewStarterMarkdown(title: string) {
  return `# ${title}\n\n## 一、面试概览\n\n- 面试岗位：\n- 面试日期：\n- 面试结果：\n\n## 二、面试问答\n\n### 1. （填写面试问题）\n\n先用正文概括回答结论，再补充必要的背景、原理和实际经历。\n\n#### 1) 核心要点\n- 要点一\n- 要点二\n\n#### 2) 实现或分析步骤\n- 步骤一\n- 步骤二\n\n## 三、复盘与改进\n\n- 表现较好的部分：\n- 需要补充的知识：\n- 下一步行动：\n`;
}

/** 一次 AI 回答写回面经后的结果 */
export interface AiAnswerInsertion {
  markdown: string;
  /** 命中的题目标题（写入到它这一小节末尾）；null 表示写进文末「补充问答」 */
  anchorTitle: string | null;
  /** 新建小标题的级别，便于 UI 提示 */
  headingLevel: number;
}

interface MarkdownHeading {
  /** 该标题行在原文中的起始偏移 */
  start: number;
  level: number;
  title: string;
}

const HEADING_RE = /^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;
const FENCE_RE = /^\s*(```|~~~)/;
const SUPPLEMENT_TITLE = '补充问答（AI）';

/**
 * 把答案正文里的标题降级，避免 AI 自带 `## 1. 根本原因` 这类标题污染面经结构：
 * 数字小标题转成四级 `#### 1) xxx`，其余标题转成加粗行，代码块内不动。
 * 传入 question 时，若答案开头只是复述题目的标题，则直接丢掉。
 */
export function normalizeAnswerHeadings(answer: string, question?: string): string {
  const lines = answer.split(/\r?\n/);
  const output: string[] = [];
  let insideFence = false;
  let seenContent = false;

  for (const line of lines) {
    if (FENCE_RE.test(line)) {
      insideFence = !insideFence;
      output.push(line);
      seenContent = true;
      continue;
    }
    if (insideFence) {
      if (line.trim()) seenContent = true;
      output.push(line);
      continue;
    }

    const heading = line.match(HEADING_RE);
    if (!heading) {
      if (line.trim()) seenContent = true;
      output.push(line);
      continue;
    }

    const headingText = heading[2].trim();
    if (!seenContent && question) {
      const { hits, ratio } = bigramHit(question, headingText);
      if (hits >= 3 && ratio >= 0.5) continue;
    }

    seenContent = true;
    if (!headingText) continue;
    const numberedPoint = headingText.match(/^(\d+)(?:[.、)）])\s*(.+)$/);
    if (numberedPoint) {
      output.push('', `#### ${numberedPoint[1]}) ${numberedPoint[2]}`, '');
    } else {
      output.push('', `**${headingText}**`, '');
    }
  }

  return output.join('\n');
}

function parseHeadings(markdown: string): MarkdownHeading[] {
  const headings: MarkdownHeading[] = [];
  let offset = 0;
  let inFence = false;

  for (const line of markdown.split('\n')) {
    if (FENCE_RE.test(line)) inFence = !inFence;
    if (!inFence) {
      const matched = line.match(HEADING_RE);
      if (matched) {
        headings.push({ start: offset, level: matched[1].length, title: matched[2].trim() });
      }
    }
    offset += line.length + 1;
  }

  return headings;
}

function normalizeForMatch(text: string): string {
  return text
    .replace(/[\s#>*_`~\-—–·、，,。.：:；;！!？?（）()【】[\]「」“”"'/\\|]/g, '')
    .toLowerCase();
}

/** 用二元组重合度判断「这个问题在问哪个小题」，避免引入分词依赖 */
function bigramHit(question: string, title: string): { hits: number; ratio: number; coverage: number } {
  const q = normalizeForMatch(question);
  const t = normalizeForMatch(title);
  if (!q || !t) return { hits: 0, ratio: 0, coverage: 0 };
  if (q === t) return { hits: q.length, ratio: 1, coverage: 1 };

  const grams = new Set<string>();
  for (let i = 0; i < t.length - 1; i += 1) grams.add(t.slice(i, i + 2));

  let hits = 0;
  for (let i = 0; i < q.length - 1; i += 1) {
    if (grams.has(q.slice(i, i + 2))) hits += 1;
  }

  // 问题原文就是标题的一部分（如「手写防抖」对「1. 手写防抖」）算完全命中
  if (q.length >= 2 && t.includes(q)) {
    return { hits: Math.max(hits, 3), ratio: 1, coverage: 1 };
  }

  return {
    hits,
    ratio: hits / Math.max(1, q.length - 1),
    // 标题自身被覆盖的比例：问题里多一句追问也不会把匹配冲淡
    coverage: hits / Math.max(1, t.length - 1),
  };
}

/** 找到与问题最贴合的标题；贴合度不够就返回 null，宁可追加到文末也不乱插 */
export function findRelatedHeading(markdown: string, question: string): MarkdownHeading | null {
  const headings = parseHeadings(markdown);
  let best: MarkdownHeading | null = null;
  let bestScore = 0;

  for (const heading of headings) {
    const { hits, coverage } = bigramHit(question, heading.title);
    if (hits < 3 || coverage < 0.6) continue;
    // 覆盖度优先，其次更深的层级（更具体），最后才是顺序
    const score = coverage * 100 + heading.level;
    if (score > bestScore) {
      bestScore = score;
      best = heading;
    }
  }

  return best;
}

function preferHeadingLevel(level: number): number {
  // 沿用文档约定：题目是 ###，题下追问是「#### 追问：xxx」，所以比命中标题再深一层，最深到四级
  return Math.min(4, Math.max(3, level + 1));
}

function tidy(markdown: string): string {
  return `${markdown.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
}

/**
 * 把一条 AI 问答写回面经 Markdown。
 * 优先插到问题对应小题的末尾（下一个同级或更高级标题之前），匹配不到就放进文末「补充问答」。
 */
export function insertAiAnswer(
  markdown: string,
  question: string,
  answer: string
): AiAnswerInsertion {
  const cleanQuestion = question.trim().replace(/\s+/g, ' ');
  const cleanAnswer = normalizeAnswerHeadings(answer.trim(), cleanQuestion).replace(/\n{3,}/g, '\n\n').trim();
  if (!cleanQuestion || !cleanAnswer) {
    return { markdown, anchorTitle: null, headingLevel: 3 };
  }

  const headings = parseHeadings(markdown);
  const matched = findRelatedHeading(markdown, cleanQuestion);

  if (matched) {
    const level = preferHeadingLevel(matched.level);
    const nextSameLevel = headings.find(
      (heading) => heading.start > matched.start && heading.level <= matched.level
    );
    const sectionEnd = nextSameLevel ? nextSameLevel.start : markdown.length;
    const before = markdown.slice(0, sectionEnd).replace(/\s+$/, '');
    const after = markdown.slice(sectionEnd).replace(/^\n+/, '');
    const block = `${'#'.repeat(level)} 追问：${cleanQuestion}\n\n${cleanAnswer}`;

    return {
      markdown: tidy(after ? `${before}\n\n${block}\n\n${after}` : `${before}\n\n${block}`),
      anchorTitle: matched.title,
      headingLevel: level,
    };
  }

  // 没有可对应的题目：统一收进「补充问答（AI）」小节，避免每次追加都新开一节
  const supplement = headings.find(
    (heading) => heading.level <= 2 && heading.title.replace(/\s/g, '') === SUPPLEMENT_TITLE
  );

  if (supplement) {
    const nextSameLevel = headings.find(
      (heading) => heading.start > supplement.start && heading.level <= supplement.level
    );
    const sectionEnd = nextSameLevel ? nextSameLevel.start : markdown.length;
    const before = markdown.slice(0, sectionEnd).replace(/\s+$/, '');
    const after = markdown.slice(sectionEnd).replace(/^\n+/, '');
    const block = `### ${cleanQuestion}\n\n${cleanAnswer}`;

    return {
      markdown: tidy(after ? `${before}\n\n${block}\n\n${after}` : `${before}\n\n${block}`),
      anchorTitle: SUPPLEMENT_TITLE,
      headingLevel: 3,
    };
  }

  const base = markdown.replace(/\s+$/, '');
  const block = `## ${SUPPLEMENT_TITLE}\n\n### ${cleanQuestion}\n\n${cleanAnswer}`;

  return {
    markdown: tidy(base ? `${base}\n\n${block}` : block),
    anchorTitle: null,
    headingLevel: 3,
  };
}
