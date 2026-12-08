import type { FlashCard } from '@/types';
import type { ChatMessage } from '../types';
import { extractJsonFromLlm } from './parse-jd';

/** 单张卡片送进模型时的答案上限，避免一次请求过长 */
const MAX_ANSWER_CHARS = 1200;
/** 一次最多出几道题，控制单次请求的 token */
export const MAX_CARDS_PER_REQUEST = 6;

/** 一张卡片的出题请求：带上上一版题目的考点与题干，强制模型换个问法 */
export interface QuizGenerationTarget {
  card: FlashCard;
  previousPoint?: string;
  previousStem?: string;
}

const QUIZ_SYSTEM_PROMPT = `你是面试题库的出题老师。把给定的「面试问答卡片」改写成一道单选题，用来检验读者是否真的理解了这个知识点。

出题规则：
1. 先确定这张卡片的「考点」（一句话，具体到技术对象和行为，例如「React 中 useMemo 的依赖是浅比较」），再据此出题。
2. 题干必须自足且具体：写清技术对象与场景（例如「在 React 18 里给 useMemo 传一个对象字面量做依赖」），没看过卡片的人也能答上来。严禁出现「以下哪项最符合卡片强调的原则」「关于这张卡片」「下列说法正确的是」这类空泛题干，全文不得出现「卡片」二字。
3. 只考答案里的核心结论、关键因果或取舍，不考版本号、人名、无关细节，也不要照抄答案当题干。
4. 一共 4 个选项，有且只有一个正确。正确项是答案结论的改写，不能逐字照抄原答案（否则读者靠关键词匹配就能选对）。
5. 3 个干扰项必须是「同领域里常见但错误的说法」：概念混淆、因果倒置、条件说反、漏掉边界条件。禁止出现明显荒谬、长度异常、或「以上都对/都不对」这类选项。
6. 4 个选项长度尽量接近（每条 8~30 字），互斥、不重叠、不能有两个说法都成立。
7. 同一批题里每道题的考点必须互不相同：不能把同一条规律换个说法出两遍，也不能用同一套题干模板套不同卡片。
8. explanation 用 1~2 句话说明正确项为什么对、最容易被误选的那一项错在哪。
9. distractors 要给**每一个错误选项**各写一条「误解诊断」：选了这个选项的人，脑子里具体把什么和什么搞混了。必须写成「把 X 当成 Y」「把因果说反了」「漏掉了某个条件」这种可指认的错误，不要写「这个说法不正确」「不符合题意」这类空话。
10. 如果给了某张卡片「上次考过的角度」，这次的题必须换一个角度：考点和题干都不能和上一版实质重复（换个说法、换个表述顺序不算换角度）。
11. 答案里如果有大段代码，不要把它做成选项，只考代码背后的原理。
12. 全部用中文。输出严格的 JSON，不要 Markdown、不要解释性前后缀。

输出结构：
{
  "items": [
    {
      "cardId": "原样返回传入的卡片 id",
      "point": "考点，一句话",
      "stem": "题干",
      "options": ["选项1", "选项2", "选项3", "选项4"],
      "answerIndex": 0,
      "explanation": "解析",
      "distractors": [
        { "optionIndex": 1, "misconception": "误解诊断", "correction": "怎么区分" }
      ]
    }
  ]
}`;

function clipAnswer(answer: string): string {
  const plain = answer
    .replace(/```[\s\S]*?```/g, (block) => block.slice(0, 200))
    .replace(/\r\n/g, '\n')
    .trim();
  return plain.length > MAX_ANSWER_CHARS ? `${plain.slice(0, MAX_ANSWER_CHARS)}…` : plain;
}

export function buildQuizMessages(targets: QuizGenerationTarget[]): ChatMessage[] {
  const payload = targets.map(({ card, previousPoint, previousStem }) => ({
    cardId: card.id,
    chapter: card.chapterId,
    question: card.question,
    answer: clipAnswer(card.answer),
    ...(previousPoint || previousStem
      ? {
          previous: {
            ...(previousPoint ? { point: previousPoint } : {}),
            ...(previousStem ? { stem: previousStem } : {}),
          },
        }
      : {}),
  }));

  const userPrompt = [
    `请为下面 ${payload.length} 张卡片各出一道单选题，按 cardId 一一对应返回；每道题的考点不能重复。`,
    '带 previous 字段的卡片，说明之前已经考过那个角度，这次必须换一个考点和题干。',
    JSON.stringify(payload, null, 2),
  ].join('\n\n');

  return [
    { role: 'system', content: QUIZ_SYSTEM_PROMPT },
    { role: 'user', content: userPrompt },
  ];
}

export function parseQuizPayload(content: string): unknown {
  return extractJsonFromLlm(content);
}
