/**
 * MPX 模块的「轻量统计」入口。
 *
 * 首页和各模块卡片只需要「多少章、多少张卡」这两个数字，但 mpx.ts 会把
 * 三份 Markdown 指南（几十 KB）解析成 78 张卡，属于首屏完全不用的数据。
 * 这里把数字单独拎出来，让首页不必为了显示计数而下载并解析整份题库。
 *
 * 数字与 mpx.ts 实际数据的一致性由 unit test（__tests__/counts.test.ts）守住。
 */
export const MPX_TOTAL_CARD_COUNT = 78;

export const MPX_CHAPTER_COUNT = 4;
