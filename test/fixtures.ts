import type { Article, Block, Verse, VerseRange } from "@/lib/types";

const stamp = { articleId: "a1", createdAt: "2026-11-01T00:00:00Z", updatedAt: "2026-11-01T00:00:00Z" };

export const COR: Omit<VerseRange, "chapterStart" | "verseStart"> = { abbrZh: "林前", zh: "哥林多前書", en: "1 Corinthians", abbrEn: "1Co" };

export function verses(chapter: number, from: number, to = from): Verse[] {
  return Array.from({ length: to - from + 1 }, (_, i) => ({
    abbrZh: "林前",
    zh: "哥林多前書",
    en: "1 Corinthians",
    abbrEn: "1Co",
    chapter,
    verse: from + i,
    text: `第${from + i}節的經文`,
    version: "unv",
  }));
}

/** A daily devotional: reading passage, questions, devotion, memory verse, prayer */
export function dailyBlocks(): Block[] {
  return [
    {
      ...stamp,
      id: "b1",
      order: 1,
      type: "verse",
      subheading: null,
      content: { ranges: [{ ...COR, chapterStart: 15, verseStart: 1, verseEnd: 3 }], verses: verses(15, 1, 3) },
    },
    { ...stamp, id: "b2", order: 2, type: "questions", subheading: "觀察與思想", content: { items: ["第一題？", "第二題？"] } },
    { ...stamp, id: "b3", order: 3, type: "richtext", subheading: "今日靈修", content: { html: "<p>靈修內文</p>" } },
    {
      ...stamp,
      id: "b4",
      order: 4,
      type: "verse",
      subheading: "背誦經文",
      content: { ranges: [{ ...COR, chapterStart: 15, verseStart: 10 }], verses: verses(15, 10), displayMode: "inline" },
    },
    { ...stamp, id: "b5", order: 5, type: "richtext", subheading: "回應與禱告", content: { html: "<p>禱告</p>" } },
  ];
}

export function makeArticle(overrides: Partial<Article> = {}): Article {
  return {
    id: "a1",
    publicationUid: "bible-on-air",
    date: "2026-11-26",
    title: "復活福音的恩典",
    status: "published",
    verseRange: "林前15:1-3",
    articleTemplateId: 1,
    coverImageUrl: "/uploads/cover.jpg",
    publishedAt: "2026-11-26T00:00:00Z",
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    blocks: dailyBlocks(),
    ...overrides,
  };
}
