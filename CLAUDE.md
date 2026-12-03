# bible-on-air-web — CLAUDE.md

## 專案概覽

Bible On Air（BOA）的前端網站，提供教會每日靈修內容的閱讀介面與編輯後台。

- **框架**：Next.js App Router（TypeScript）
- **樣式**：Tailwind CSS
- **後端 API**：`bible-on-air-api`（NestJS，本機預設 `http://localhost:3001`）
- **環境變數**：`API_INTERNAL_URL`（此 server 連到 API 的位址，build 時寫入 `/api`、`/uploads` 轉發規則；Docker 預設 `http://api:3001`），本機可沿用 `NEXT_PUBLIC_API_BASE_URL`
- **部署**：`Dockerfile`（Next standalone），compose 檔在 `bible-on-air-api/deploy/`

---

## 專案結構

```text
bible-on-air-web/
├── app/
│   ├── (reader)/                        # 閱讀端（ISR，公開）
│   │   ├── layout.tsx
│   │   ├── page.tsx                     # / → 導向今日靈修
│   │   ├── [date]/
│   │   │   └── page.tsx                 # /2026-04-21
│   │   └── history/
│   │       └── page.tsx                 # /history（monthly list）
│   ├── (studio)/                        # 編輯後台（CSR，需登入）
│   │   ├── layout.tsx                   # 驗證 middleware，未登入導向 /login
│   │   └── studio/
│   │       ├── page.tsx                 # /studio（依角色顯示 dashboard）
│   │       ├── articles/
│   │       │   ├── new/
│   │       │   │   └── page.tsx         # /studio/articles/new
│   │       │   └── [id]/
│   │       │       ├── edit/
│   │       │       │   └── page.tsx     # /studio/articles/[id]/edit
│   │       │       └── review/
│   │       │           └── page.tsx     # /studio/articles/[id]/review
│   │       ├── images/
│   │       │   └── page.tsx             # /studio/images
│   │       └── publish/
│   │           └── page.tsx             # /studio/publish
│   ├── login/
│   │   └── page.tsx                     # /login
│   ├── globals.css
│   └── layout.tsx                       # Root layout
├── components/
│   ├── reader/                          # 閱讀端元件
│   └── studio/                          # 編輯後台元件
├── lib/
│   ├── api.ts                           # API fetch 封裝
│   └── types.ts                         # 共用型別定義
└── public/
```

---

## 路由對照表

### Reader side（public，ISR）

| 路由       | 說明                           |
| ---------- | ------------------------------ |
| `/`        | 導向今日靈修                   |
| `/[date]`  | 每日靈修頁，e.g. `/2026-04-21` |
| `/history` | 歷史內容 monthly list          |

### Studio side（需登入，CSR）

| 路由                           | 角色         | 說明                     |
| ------------------------------ | ------------ | ------------------------ |
| `/studio`                      | 全部         | 依角色顯示對應 dashboard |
| `/studio/articles/new`         | editor       | 新增文章                 |
| `/studio/articles/[id]/edit`   | editor       | 編輯文章                 |
| `/studio/articles/[id]/review` | reviewer     | Review mode              |
| `/studio/images`               | image_editor | 圖片上傳                 |
| `/studio/publish`              | manager      | 發布頁                   |
| `/studio/plan/sermons`、`/studio/plan`、`/studio/plan/[weekStart]` | manager | 進度安排：講道主題（一年每週的主題、經文、節期與備註）、每日經文（年度表）、單週切段派入各天 |
| `/studio/assign`               | manager      | 分派（寫作／校稿／圖片名單輪流） |
| `/studio/my`                   | editor       | 我的稿件（依分派）       |
| `/studio/write/[date]`、`/compose` | editor   | ① 讀經模式（筆記）② 寫作模式 |
| `/studio/review`               | reviewer     | 本週校閱（直接修改、留話） |
| `/studio/images`、`/studio/images/[weekStart]` | image_editor | 圖片首頁、本週圖片 |
| `/studio/users`                | manager、小組負責人 | 同工與權限（小組角色、牧者開關、邀請、停用） |

`/studio` 依角色顯示首頁：manager → 本週進度、editor → 我的稿件、reviewer → 校閱、image_editor → 圖片。
後台畫面使用 `app/styles/studio.css` 的 `st-*` 色票（晴空），寫作模式可切換深色主題（`.studio-night`）。

### Auth

| 路由     | 說明   |
| -------- | ------ |
| `/login` | 登入頁 |
| `/invite/[token]` | 從邀請信的連結設定密碼並登入 |
| `/forgot-password` | 寄出重設密碼的信（不透露 Email 是否有帳號） |
| `/reset/[token]` | 從重設信的連結設定新密碼（一小時內、只能用一次） |
| `/studio/profile` | 個人資料：改名字、上傳頭像、修改密碼（右上角頭像選單，登出也在這裡） |

小組負責人（`user.teams[team] === "lead"`）可以使用「分派」與「同工」，但只能調整自己負責的小組。後台每次載入都會用 `/auth/me` 更新登入者的角色；帳號被停用時會自動登出。

---

## 頁面策略

| 區塊        | 渲染策略                | 說明                       |
| ----------- | ----------------------- | -------------------------- |
| Reader side | ISR (revalidate: 86400) | SEO 友善，內容一天更新一次 |
| Studio side | CSR                     | 需登入，不需要 SEO         |
| `/login`    | CSR                     | 表單互動                   |

---

## 資料型別（`lib/types.ts`）

```ts
export type ArticleSummary = {
  id: string;
  publicationUid: string;
  date: string; // "YYYY-MM-DD"
  title: string | null;
  status: "published" | "draft" | "reviewed";
  articleTemplateId: string | null;
  coverImageUrl: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Block = VerseBlock | QuestionsBlock | RichtextBlock;

export type VerseRange = {
  abbrZh: string;
  chapterStart: number;
  verseStart: number;
  chapterEnd?: number;
  verseEnd?: number;
};

export type Verse = {
  abbrZh: string;
  zh: string;
  en: string;
  abbrEn: string;
  chapter: number;
  verse: number;
  text: string;
  version: string;
};

export type VerseBlock = {
  id: string;
  articleId: string;
  order: number;
  type: "verse";
  subheading: string | null;
  content: { ranges: VerseRange[] };
  verses: Verse[];
  createdAt: string;
  updatedAt: string;
};

export type QuestionsBlock = {
  id: string;
  articleId: string;
  order: number;
  type: "questions";
  subheading: string | null;
  content: { items: string[] };
  createdAt: string;
  updatedAt: string;
};

export type RichtextBlock = {
  id: string;
  articleId: string;
  order: number;
  type: "richtext";
  subheading: string | null;
  content: { html: string };
  createdAt: string;
  updatedAt: string;
};

export type Article = ArticleSummary & {
  blocks: Block[];
};

export type UserRole =
  | "super_admin"
  | "manager"
  | "editor"
  | "reviewer"
  | "image_editor";

export type User = {
  id: string;
  email: string;
  name: string;
  roles: UserRole[];
};
```

---

## API 封裝（`lib/api.ts`）

```ts
const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3001";
const PUB = "bible-on-air";

export async function getArticles(): Promise<ArticleSummary[]> {
  const res = await fetch(`${BASE}/api/v1/magazines/${PUB}/articles`, {
    next: { revalidate: 86400 },
  });
  if (!res.ok) throw new Error("Failed to fetch articles");
  return res.json();
}

export async function getArticle(date: string): Promise<Article> {
  const res = await fetch(`${BASE}/api/v1/magazines/${PUB}/articles/${date}`, {
    next: { revalidate: 86400 },
  });
  if (!res.ok) throw new Error(`Failed to fetch article: ${date}`);
  return res.json();
}
```

---

## Block 渲染邏輯

每篇文章由有序的 `blocks[]` 組成，依 `order` 排序後逐一渲染。

| Block type  | 元件               | 說明                                                           |
| ----------- | ------------------ | -------------------------------------------------------------- |
| `verse`     | `<VerseBlock>`     | 顯示 `subheading`（若有）+ `verses[].text` 逐節渲染            |
| `questions` | `<QuestionsBlock>` | 顯示 `subheading` + `items` 清單                               |
| `richtext`  | `<RichtextBlock>`  | 顯示 `subheading`（若有）+ `dangerouslySetInnerHTML` 渲染 HTML |
| `outline`   | `<OutlineBlock>`   | 本書大綱：自動編號的大段（標題、範圍）與段落（範圍、說明）；編輯用 `OutlineBlockEditor`，可從文字貼上 |

一年的週次：每週是週一到週日（最後一天就是主日），週六落在那一年的週都算（2026 年第 1 週是 12/29 – 1/4，第 2 週是 1/5 – 1/11；`mondaysOfYear`、`yearWeekLabel`）。
主日經文與每日經文可以有好幾段：慣例是同一卷書用「、」、不同書卷用「；」（`路4:15-21；賽61`），「，」「,」「;」也都接受（`lib/passage.ts`）；經文跨書卷時，閱讀端和讀經模式會在換書卷處標出書卷與章。

書卷鳥瞰日（進度安排勾選「鳥瞰」）：讀經模式改為整卷書逐章閱讀；寫作模式可把「段落小標」筆記複製成大綱的大段、其他筆記成為段落。

---

## 圖片處理

- `coverImageUrl` 為相對路徑（如 `/uploads/...`），直接使用；`/uploads/*` 由 Next rewrite 轉給 API。
- `images.unoptimized: true`，圖片不經 Next 最佳化。

---

## Stage 1 開發進度

### 已完成

- [x] 每日靈修頁（`/[date]`）
- [x] Mini day picker / 歷史頁基本導航

### 待辦（依序）

**1. 登入系統**

- [x] `[1c]` 前端登入頁（`/login`） + token 儲存 + route protection

**2. 文章編輯**

- [x] `[2a]` 新增文章頁（`/studio/articles/new`、`/studio/articles/[id]/edit`；選 article template、帶入 blocks、填日期）
- [x] `[2b]` Verse block 編輯（輸入範圍 → 查詢顯示）
- [x] `[2c]` Questions block 編輯（逐題輸入）
- [x] `[2d]` Richtext block 編輯（選套件）
- [x] `[2e]` 編輯已存在的文章
- [x] `[2f]` 補完編輯功能（例如鳥瞰 template 才比較會用到的 richtext 清單、subheading、鳥瞰 template 顯示）

**3. 圖片上傳**

- [x] `[3b]` 前端：批次上傳介面（`/studio/images`）

**4. Migration 爬蟲**（確認爬蟲搬來的資料顯示正確）

- [x] （主要在後端和另一個爬蟲程式）

- [x] 後台「從舊網站同步」（`/studio/sync`）與編輯頁「從舊網站補齊」

**5. Editor & Image Editor Dashboard**（`/studio`）

- [x] `[5a]` Editor dashboard（所有 draft / reviewed 文章列表）
- [x] `[5b]` Image editor dashboard（待上傳圖片日期列表）

**6. History View**

- [x] `[6b]` 前端：Monthly list view（`/history`、`/history/[month]`）

**7. Review mode + Reviewer Dashboard**

- [x] `[7a]` Reviewer dashboard（待 review 文章列表）
- [x] `[7b]` Review mode UI（`/studio/articles/[id]/review`；閱讀視圖 + 狀態按鈕 + 下一篇；hover edit 尚未實作）

**8. Manager 發布 + Dashboard**

- [x] `[8b]` Manager dashboard（`/studio/publish`） + 發布按鈕

**9. PDF 匯出**

- [x] `[9b]` 列印頁（`/studio/print?from=&to=`），瀏覽器存成 PDF

---

## 開發規範

- 檢查：`yarn typecheck`、`yarn lint`、`yarn lint:styles`（顏色只能來自 `app/styles/colors.css`）、`yarn test`（Vitest，`lib/**/*.test.ts`、`components/**/*.test.tsx`）、`yarn build`；CI 在 `.github/workflows/ci.yml`。
- E2E：`yarn e2e`（Playwright，真的 API + 自己的資料庫 `boa_e2e_web`，每次清空），說明見 `e2e/README.md`。
- **樣式規範：`docs/style-guide.md`**（顏色三層結構、字型分工、共用元件、待整理清單）。改樣式前先看。

- 使用 TypeScript，避免 `any`。
- Server Component 優先；只有需要互動或瀏覽器 API 的元件才加 `"use client"`。
- 樣式使用 Tailwind CSS，避免 inline style；頁面寫排版，長相交給共用元件（`components/ui`、`components/brand`）或 `lib/styles.ts`。
- 日期格式統一用 `YYYY-MM-DD`（ISO 8601），顯示時再轉換為中文格式。
- Reader side 元件放 `components/reader/`，Studio side 元件放 `components/studio/`。

---

## 已知 Publication / Publisher

| 欄位            | 值             |
| --------------- | -------------- |
| Publication UID | `bible-on-air` |
| Publisher UID   | `nghcc`        |
