// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeArticle } from "@/test/fixtures";
import { ArticleView, formatDateTC, isEmptyBlock, readingRef } from "./ArticleView";

const sections = (container: HTMLElement) => [...container.querySelectorAll("section.reader-page")] as HTMLElement[];

describe("ArticleView", () => {
  it("shows the date, reading reference and title in the header", () => {
    render(<ArticleView article={makeArticle()} />);
    const header = screen.getByRole("banner");
    expect(within(header).getByText(/2026年11月26日/)).toBeTruthy();
    expect(within(header).getByText("哥林多前書 15:1–3")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "復活福音的恩典" })).toBeTruthy();
  });

  it("shows every filled section in order, with its heading", () => {
    render(<ArticleView article={makeArticle()} />);
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["哥林多前書 15:1–3", "觀察與思想", "今日靈修", "背誦經文", "回應與禱告"]);
  });

  it("leaves out empty sections", () => {
    const article = makeArticle();
    article.blocks = article.blocks.map((b) => (b.type === "questions" ? { ...b, content: { items: ["  "] } } : b));
    render(<ArticleView article={article} />);
    expect(screen.queryByText("觀察與思想")).toBeNull();
  });

  it("heads the reading passage with its reference, and puts the memory verse's reference below it", () => {
    const { container } = render(<ArticleView article={makeArticle()} />);
    // The reading passage has no trailing "── reference" line
    const trailing = [...container.querySelectorAll("p")].filter((p) => p.textContent?.startsWith("──"));
    expect(trailing.map((p) => p.textContent)).toEqual(["── 哥林多前書 15:10"]);
  });

  it("on the plain (desktop) layout shows the cover once, under the title", () => {
    const { container } = render(<ArticleView article={makeArticle()} />);
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(sections(container)).toHaveLength(0);
  });

  it("as pages (phones): the opening and each section are a page, and the cover also sits in 背誦經文", () => {
    const { container } = render(<ArticleView article={makeArticle()} paged />);
    const pages = sections(container);
    expect(pages).toHaveLength(6);
    expect(pages[0].classList.contains("reader-opening")).toBe(true);

    // Under the title the cover is hidden on phones; in 背誦經文 it shows only on phones
    const [underTitle, inMemory] = screen.getAllByRole("img").map((img) => img.parentElement!);
    expect(underTitle.className).toContain("max-sm:hidden");
    expect(inMemory.className).toContain("sm:hidden");

    const memory = pages.find((p) => p.textContent?.includes("背誦經文"))!;
    const order = [...memory.querySelectorAll("h2, img, blockquote")].map((el) => el.tagName);
    expect(order).toEqual(["H2", "IMG", "BLOCKQUOTE"]);
  });

  it("keeps the cover under the title when there is no 背誦經文", () => {
    const article = makeArticle();
    article.blocks = article.blocks.filter((b) => b.subheading !== "背誦經文");
    render(<ArticleView article={article} paged />);
    const covers = screen.getAllByRole("img");
    expect(covers).toHaveLength(1);
    expect(covers[0].parentElement!.className).not.toMatch(/(^| )(max-)?sm:hidden/);
  });

  it("can leave the cover out (review mode)", () => {
    render(<ArticleView article={makeArticle()} showCover={false} paged />);
    expect(screen.queryAllByRole("img")).toHaveLength(0);
  });

  it("says when verses could not be loaded instead of failing", () => {
    const article = makeArticle();
    article.blocks = article.blocks.map((b) =>
      b.type === "verse" && !b.subheading ? { ...b, content: { ...b.content, verses: [], versesUnavailable: true } } : b,
    );
    render(<ArticleView article={article} />);
    expect(screen.getByText("經文暫時無法載入，請稍後再試。")).toBeTruthy();
  });
});

describe("article helpers", () => {
  it("formats dates in Chinese", () => {
    expect(formatDateTC("2026-01-05")).toBe("2026年1月5日");
  });

  it("finds the reading passage (the verse block without a heading)", () => {
    expect(readingRef(makeArticle())).toBe("哥林多前書 15:1–3");
    const overview = makeArticle();
    overview.blocks = overview.blocks.filter((b) => b.subheading);
    expect(readingRef(overview)).toBeNull();
  });

  it("knows which blocks are empty", () => {
    const [verse, questions, richtext] = makeArticle().blocks;
    expect(isEmptyBlock(verse)).toBe(false);
    expect(isEmptyBlock({ ...verse, content: { ...verse.content, ranges: [] } } as typeof verse)).toBe(true);
    expect(isEmptyBlock({ ...questions, content: { items: [""] } } as typeof questions)).toBe(true);
    expect(isEmptyBlock({ ...richtext, content: { html: "<p> </p>" } } as typeof richtext)).toBe(true);
  });
});
