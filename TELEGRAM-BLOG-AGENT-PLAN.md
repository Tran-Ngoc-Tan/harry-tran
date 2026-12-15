# Telegram-to-Blog Gemini AI Agent Plan

Architecture and step-by-step setup plan for turning links (web articles, Facebook, LinkedIn) or screenshots sent to a Telegram bot into 5,000+ word illustrated blog posts published to `https://tranngoctan.io.vn/#blog`.

---

## 1. Current Blog Architecture Audit

Your website is a **Docusaurus v3.7** site deployed as a **Cloudflare Worker with Static Assets**—which is an ideal foundation because you already run a Worker API on your custom domain:

- **Hosting & Routing**: [`wrangler.jsonc`](wrangler.jsonc) serves static assets from `./build` and routes `/api/*` directly to [`worker/index.js`](worker/index.js) on `tranngoctan.io.vn`.
- **Blog Rendering**: [`BlogDrawer.jsx`](src/components/homepage/BlogDrawer.jsx) handles `#blog` and `#blog/<slug>` (mounted via [`Header.jsx`](src/components/homepage/Header.jsx)). It fetches Markdown files at runtime, renders Markdown tables, copyable code blocks, sticky TOCs, PNG covers (`1408×768`), and SVG diagrams (`1100×580`).
- **Current Limitation**: Post metadata is currently hardcoded in [`blogPosts.js`](src/data/blogPosts.js) (`BLOG_POSTS`, 14 posts), Markdown lives in `static/blog/posts/`, and images live in `static/img/blog/`. UI labels like `"14 Guides"` and `"28 Visuals"` are also hardcoded in [`BlogDrawer.jsx`](src/components/homepage/BlogDrawer.jsx#L585-L666).

---

## 2. Recommended End-to-End Architecture

Instead of rebuilding Docusaurus on every post (slow, bloats Git with 1–5 MB images per post, and risky if AI Markdown breaks a build), the cleanest architecture extends your **existing Cloudflare Worker** with **Cloudflare Workflows + D1 + R2**:

```mermaid
flowchart TD
    U["You (Telegram App)"] -->|"Send URL, text, or screenshot(s)"| TG["Telegram Bot API"]
    TG -->|"Webhook POST /api/telegram/webhook"| W["Cloudflare Worker (worker/index.js)"]
    W -->|"Verify secret + your Telegram User ID"| WF["Cloudflare Workflow (Durable Pipeline)"]

    WF --> S1["1. Ingest & Extract (URL Fetch / Vision OCR)"]
    S1 -->|"FB/LI blocked"| WAIT["Pause via waitForEvent + Ask You for Screenshot"]
    WAIT -->|"You reply with screenshot(s)"| S1

    S1 --> S2["2. Deep Research (Gemini + Google Search Grounding + URL Context)"]
    S2 --> S3["3. Master Outline & Visual Blueprint (JSON, 8-10 sections)"]
    S3 --> S4["4. Section-by-Section Drafting (5,000-7,000+ words)"]
    S3 --> S5["5. Visual Pipeline (1x Cover Image + SVG Diagram + Data Chart)"]

    S4 --> S6["6. Assemble, Word-Count Check & Save Draft"]
    S5 --> S6
    S6 --> R2["Cloudflare R2 (Markdown + PNG/WebP + SVG)"]
    S6 --> D1["Cloudflare D1 (Post Metadata + Draft/Published Status)"]

    S6 -->|"Send Preview Link + Publish/Discard Buttons"| TG
    U -->|"Tap Publish"| W
    W -->|"Mark Published in D1"| D1

    SITE["BlogDrawer.jsx (tranngoctan.io.vn/#blog)"] -->|"GET /api/blog/posts & /api/blog/assets/*"| W
    W --> D1
    W --> R2
```

### Why These Architectural Choices Matter

| Problem | Why Naive Approaches Fail | Recommended Design |
| :--- | :--- | :--- |
| **Long generation time (2–5 min)** | Telegram webhooks timeout in seconds and retry duplicates; standard serverless functions timeout at 30–60s. | **Cloudflare Workflows**: Webhook responds `200 OK` in <200ms and starts a durable workflow. Each LLM/image call is a retriable `step.do()`. Waiting on Gemini or user screenshots consumes **0 ms CPU**. |
| **Facebook & LinkedIn login walls** | Both block server-side scraping ~80%+ of the time. | **Hybrid Ingestion + `waitForEvent()`**: Try lightweight metadata/URL context first; if blocked, bot replies asking for screenshot(s) and pauses the workflow until you send them—or you can send screenshots directly up front. |
| **Guaranteed 5,000+ quality words** | Single-shot LLM prompts plateau at ~1,500–2,500 words or pad with fluff. | **Outline → Section-by-Section Writer**: Generate an 8–10 section blueprint (600–800 words/section), draft each section in its own workflow step with running context, then verify total word count and auto-expand thin sections. |
| **Accurate charts vs. illustrations** | Diffusion/image models hallucinate or misspell numbers in charts. | **Split the visual pipeline into 3 types (Setup #3)**: (1) **Gemini Image Generation** (`gemini-3.1-flash-image`) for the `1×` 16:9 editorial cover; (2) **Validated SVG** (`1100×580`, matching your existing diagrams) for architecture/flow diagrams; (3) **Deterministic data charts** (SVG generator or QuickChart) fed exact researched numbers. |
| **Publishing without breaking your site** | Git commits trigger slow rebuilds and inflate repo size (your 14 covers are already ~34 MB). | **Cloudflare D1 + R2**: Existing 14 static posts remain untouched; new posts live in D1 + R2 and merge dynamically in `BlogDrawer.jsx`. Instant draft previews and 1-click publish/delete from Telegram. |

> **Alternative (Git-Backed PR Mode)**: If you strongly prefer every AI post to live inside Git and mirror to GitHub Pages, Step 6 can instead open a GitHub PR via `@octokit/rest` (which is already in [`package.json`](package.json#L32)) and trigger a rebuild. However, **D1 + R2** is faster, avoids Git bloat, and supports instant Telegram draft previews.

---

## 3. Step-by-Step Setup Plan

### Phase 0: Accounts, Keys & Prerequisites (You Do This First)
1. **Telegram Bot**:
   - Message `@BotFather` on Telegram → `/newbot` → save your **`TELEGRAM_BOT_TOKEN`**.
   - Message `@userinfobot` (or `@RawDataBot`) → save your numeric **`TELEGRAM_ALLOWED_USER_ID`** (so only *you* can trigger the agent and spend API credits).
   - Generate a random 32+ char string for **`TELEGRAM_WEBHOOK_SECRET`** *(already generated and saved in your git-ignored [`.env.local`](.env.local))*.
2. **Gemini API Key**:
   - Create an API key in [Google AI Studio](https://aistudio.google.com/) with billing enabled (pay-as-you-go is needed for higher rate limits, Google Search grounding, and image generation) → save **`GEMINI_API_KEY`** in [`.env.local`](.env.local).
   - **Google AI Pro Credits**: If you have a **Google AI Pro** subscription, claim your included **$10/month** in Gemini API / Google Cloud credits directly inside Google AI Studio (unused credits roll over and remain valid for 12 months per grant).
3. **Cloudflare Account Check**:
   - Your project already uses [`wrangler.jsonc`](wrangler.jsonc) (`harry-tran`). Make sure you are authenticated (`npx wrangler whoami`).
   - **Important Plan Note (Free Tier @ 10 Posts/Week ≈ 44 Posts/Month)**: Cloudflare Workers, Workflows, D1, and R2 Free tiers easily cover ~10 posts/week (<2% of daily Workflows steps, 0.3%/mo of R2 storage), **provided every request follows 3 Free-tier guardrails**:
     1. **1 MiB Workflow step payload cap**: Write intermediate research, drafts, and images directly to R2 inside each `step.do()` and return only the small R2 key string.
     2. **10 ms CPU cap per step**: Run 1 image per `step.do()`; stream via `delivery: "uri"` (`fetch(uri).body` → R2, <1 ms CPU) when supported, or use compact `1K` JPEG/WebP inline (~150–300 KB, ~1–3 ms decode CPU). Never convert PNG→WebP inside the Worker.
     3. **Multi-screenshot Telegram albums (`media_group_id`)**: Persist each incoming photo straight to R2 + D1 immediately, and use Workflow `step.sleep("collect-album", "5 seconds")` (0 ms CPU) instead of in-memory `setTimeout`.
   - Upgrading to **Workers Paid ($5/month)** is completely optional and only needed if Observability logs later show 10 ms CPU limit errors on unusually large payloads.

---

### Phase 1: Provision Cloudflare Storage & Dynamic Blog API
*Because this repo already has `wrangler.jsonc`, use Wrangler for project deployments and bindings.*

1. **Create D1 Database & R2 Bucket**:
   ```bash
   npx wrangler d1 create harry-tran-blog
   npx wrangler r2 bucket create harry-tran-blog-assets
   ```
2. **Add D1 Schema** (`posts` + `jobs` tables):
   - `posts`: `id`, `slug`, `number`, `title`, `subtitle`, `excerpt`, `category` / `level`, `tags_json`, `source_name`, `source_url`, `source_type` (`url` | `facebook` | `linkedin` | `screenshot`), `word_count`, `read_time`, `cover_key`, `markdown_key`, `visuals_json`, `status` (`draft` | `published` | `archived`), `preview_token`, `created_at`, `published_at`.
   - `jobs`: tracks Telegram `chat_id`, `workflow_instance_id`, `status`, pending screenshot uploads (including multi-photo Telegram `media_group_id` buffering).
3. **Update [`wrangler.jsonc`](wrangler.jsonc)**:
   - Add `d1_databases` (`DB`), `r2_buckets` (`BLOG_BUCKET`), and `workflows` (`BLOG_WORKFLOW`).
4. **Extend [`worker/index.js`](worker/index.js)**:
   - `GET /api/blog/posts` — returns published D1 posts (plus a specific draft if `?preview=<token>` matches).
   - `GET /api/blog/assets/<key>` — streams Markdown/PNG/SVG from R2 with strong caching headers and safe content types.
5. **Update [`BlogDrawer.jsx`](src/components/homepage/BlogDrawer.jsx)**:
   - Fetch `/api/blog/posts` when the drawer opens (with graceful fallback to static `BLOG_POSTS` if offline/on GitHub Pages).
   - Merge dynamic + static posts and make counts (`All N Guides`, `Visuals`, category pill counts) dynamic.
   - Add a category/filter for newly researched posts (e.g., `"AI Field Notes"` or auto-classify into Levels 1–4 + `"Research & Insights"`).
   - Handle optional `sourceRepo`/`sourceUrl` gracefully for screenshot-only posts.

---

### Phase 2: Telegram Bot Webhook & Access Control
1. **Add `POST /api/telegram/webhook`** to your Worker:
   - Validate `X-Telegram-Bot-Api-Secret-Token === env.TELEGRAM_WEBHOOK_SECRET`.
   - Reject any `message.from.id` or `callback_query.from.id` that does not match `env.TELEGRAM_ALLOWED_USER_ID`.
2. **Support All Input Formats**:
   - **URL message** (web article, blog, GitHub, Facebook, LinkedIn) + optional user notes/instructions.
   - **Single screenshot or multi-screenshot album** (`photo` + optional `caption` + `media_group_id`): Telegram sends each album photo as a separate HTTP POST, so stream every photo immediately to R2, record it in D1 under `media_group_id`, and start the Workflow only on the first photo—using `step.sleep("collect-album", "5 seconds")` (0 ms CPU) before reading all grouped photos from D1.
   - **Reply to a paused job**: If the bot asked you for a screenshot because FB/LinkedIn blocked access, replying with image(s) sends a `sendEvent("user-screenshot", ...)` to resume the waiting Cloudflare Workflow.
   - **Bot commands**: `/new` (start), `/status` (active jobs), `/drafts` (list unpublished drafts), `/publish <slug>`, `/delete <slug>`.
3. **Configure Secrets & Register Webhook**:
   ```bash
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
   npx wrangler secret put TELEGRAM_ALLOWED_USER_ID
   npx wrangler secret put GEMINI_API_KEY
   ```
   Then register the webhook once with Telegram's `setWebhook` API pointing to `https://tranngoctan.io.vn/api/telegram/webhook` with `secret_token`.

---

### Phase 3: Multi-Modal Content Extraction (Web + FB/LI Fallback)
Inside `step.do("ingest-source")`:
1. **Standard Web Pages**:
   - Fetch HTML and strip boilerplate to clean Markdown/text (or pass URL to Gemini's **URL Context** tool).
   - If the page is JS-rendered and returns empty text, optionally fall back to Cloudflare Browser Rendering or request a screenshot.
2. **Facebook & LinkedIn Links**:
   - Attempt lightweight OpenGraph metadata fetch + Gemini Search lookup on the URL/slug.
   - If insufficient text (<300 chars or login wall detected): send Telegram prompt *"LinkedIn/Facebook blocked access—reply with screenshot(s) or paste the text to continue"* and pause using `step.waitForEvent("user-screenshot", { timeout: "24 hours" })`.
3. **Screenshots (Direct or Fallback)**:
   - Fetch highest-resolution photo via Telegram `getFile`, upload raw copy to R2 temp prefix, and call **Gemini Multimodal Vision** to extract full verbatim text, author/handle, visible metrics/charts, mentioned tools/URLs, and the core thesis.

---

### Phase 4: Gemini Research, 5,000+ Word Writing & Visual Pipeline

> **Selected Configuration — Setup #3 (at 10 Posts/Week ≈ 44 Posts/Month, ~$7.08/month):**
> - **Text, Research & SVGs**: `gemini-4-hydrogen` or `gemini-3.8-flash` using **Flex inference (`service_tier: "flex"`, 50% off)**.
> - **3 Visuals per Post**: `1×` `1K` editorial cover via `gemini-3.1-flash-image` + `1×` SVG architecture diagram + `1×` deterministic data chart.
> - **Workflow Payload Guardrail**: Every `step.do()` writes its output straight to R2 and returns only the small R2 key string (staying well under the 1 MiB step payload limit).

Implement as discrete, retriable steps in `BlogGenerationWorkflow`:

1. **Step 1 — Research Plan & Grounded Web Research**:
   - Generate 6–8 deep research sub-questions from the extracted topic.
   - Call `gemini-4-hydrogen` or `gemini-3.8-flash` with **Google Search Grounding** (`tools: [{ google_search: {} }]`) enabled **only in Step 1** (cap around 10–20 search queries/post = 440–880 queries/month vs. 5,000 free/month → **$0.00/mo**) to gather authoritative documentation, recent benchmarks, real case studies, trade-offs, and verified citation URLs.
2. **Step 2 — Master Blueprint (Structured JSON)**:
   - Produce: SEO title, subtitle, excerpt, slug, tags, level/category, 8–10 detailed sections (each with key arguments, citations to use, and 600–800 word targets), plus a **Visual Plan** aligned with **Setup #3**:
     - `1× Cover Image` (16:9 editorial tech illustration via `gemini-3.1-flash-image` matching your site's navy/cobalt/slate design language).
     - `1× Architecture / Workflow Diagram` (clean `1100×580` validated SVG).
     - `1× Data Chart` (structured chart spec with real researched numbers — rendered deterministically as SVG/QuickChart so numbers are 100% faithful).
     - *(Optional if switching later to Setup #1, #2, or #4: add `1–2×` extra raster conceptual illustrations.)*
3. **Step 3 — Section-by-Section Drafting**:
   - Loop over the 8–10 sections (`step.do("write-section-i")`) using `gemini-4-hydrogen` or `gemini-3.8-flash` with **`service_tier: "flex"`** (50% cheaper), **`thinking` set to `low`/`minimal`** for prose turns, and **`google_search` disabled** (relying on the Step 1 research dossier stored in R2).
   - Style instructions match your existing guides (clear `##`/`###` hierarchy, Markdown comparison tables, `> **Architectural Takeaway:**` callouts, practical code/config examples, and real inline citations).
   - Run an automatic word-count gate: if `< 5,000` words, trigger a targeted expansion step on the shortest technical sections.
4. **Step 4 — Visual Generation & Validation**:
   - Run each cover/illustration in its own isolated `step.do("gen-image-i")` step using `gemini-3.1-flash-image` (`1K` resolution):
     - **Primary — Stream via URI (`delivery: "uri"`)**: Request `ImageResponseFormat` with `delivery: "uri"`, `image_size: "1K"`, and a compact `mime_type` (`image/jpeg` or `image/webp` where supported); then stream `fetch(uri).body` directly into R2 (`env.BLOG_BUCKET.put(key, res.body, ...)`) for < 1 ms CPU and zero base64 overhead.
     - **Fallback — Compact Inline**: If the model returns `delivery: "inline"`, request `1K` JPEG/WebP (~150–300 KB) so base64 decoding stays ~1–3 ms CPU; never convert PNG→WebP inside the Worker.
     - Store in R2 under `img/covers/<slug>.<ext>` (and `img/figures/<slug>-*.<ext>` if extra raster figures are enabled).
   - Generate SVGs → validate well-formed XML + sanitize (strip scripts/event handlers) → auto-repair once with Gemini if invalid → store in R2 under `img/diagrams/<slug>-*.svg`.
   - Render data charts deterministically from JSON specs → store in R2.
   - Inject `![Caption](/api/blog/assets/...)` references at each planned visual slot in the Markdown.
5. **Step 5 — Save Draft & Notify on Telegram**:
   - Upload final `.md` to R2 and insert `draft` row in D1.
   - Send Telegram message with cover preview, title, exact word count, visual count, private preview link (`https://tranngoctan.io.vn/#blog/<slug>?preview=<token>`), and inline buttons:
     - `✅ Publish to Blog`
     - `🎨 Regenerate Cover`
     - `🗑️ Delete Draft`

---

### Phase 5: Verification & Rollout Checklist
1. **Local dev test**: Run `npx wrangler dev` with local D1/R2/Workflows and test with sample payloads (web URL, blocked LinkedIn URL → screenshot reply, direct multi-screenshot upload).
2. **Visual & layout check**: Open `#blog/<slug>?preview=<token>` in desktop & mobile viewports, dark & light mode, verifying TOC scrolling, table overflow, cover aspect ratio, and SVG legibility.
3. **Production deploy**: `npm run build && npx wrangler deploy` and run one end-to-end test post from your phone via Telegram.

---

## 4. Estimated Monthly Operating Cost (10 Posts/Week ≈ 44 Posts/Month)

### Selected Plan Cost (Setup #3)

| Component | Monthly Cost | Notes |
| :--- | :--- | :--- |
| **Telegram Bot API** | **$0** | Free webhooks, 30 msg/s, 20 MB file downloads |
| **Cloudflare D1 + R2 + Workers + Workflows** | **$0** (Free tier) | Uses <2% of daily Workflows steps & 0.3%/mo R2 storage; **$5/mo** Paid is optional only if 10 ms CPU timeouts ever appear |
| **Gemini API — Text & Research** | **~$4.13 / mo** | `gemini-4-hydrogen` / `gemini-3.8-flash` on **Flex** (50% off, post-Jan 1, 2027 rates); Search Grounding in Step 1 only = **$0** (440–880 vs. 5,000 free/mo) |
| **Gemini API — 1 Cover + 2 SVGs/Charts** | **~$2.95 / mo** | `1×` `gemini-3.1-flash-image` (`1K` @ $0.067 × 44 = $2.95); SVG diagram + deterministic chart included in text tokens |
| **Total Out-of-Pocket** | **$0 / mo** *(~$7.08 covered by credit)* | Covered by **$10/mo Google AI Pro** credit with **~$2.92/mo** buffer |

### Reference: All 6 Model & Visual Setups (at 10 Posts/Week ≈ 44 Posts/Month, 132 Visuals/Month)

*(Calculations assume ~50K input + ~15K output tokens per 5,000-word post = 2.2M input + 0.66M output tokens/month at post-Jan 1, 2027 standard/Flex rates, plus Step-1-only Google Search grounding = $0.)*

| # | Setup | Text + Research / mo | 3 Visuals / Post (132/mo) | Total / Month | Fits $10 Credit? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Best All-Gemini Budget** | `gemini-3.5-flash-lite` (Flex): **$1.16** | `3×` `gemini-3.1-flash-lite-image` (`1K` @ $0.034): **$4.49** | **~$5.65 / mo** | **YES** (~$4.35 buffer) |
| **2** | **High-Intelligence Text + 3 Gemini Images** | `gemini-4-hydrogen` / `3.8-flash` (Flex): **$4.13** | `3×` `gemini-3.1-flash-lite-image` (`1K` @ $0.034): **$4.49** | **~$8.62 / mo** | **YES** (~$1.38 buffer) |
| **3** | **Selected — High-Intelligence Text + 1 Premium Cover + 2 SVGs/Charts** | `gemini-4-hydrogen` / `3.8-flash` (Flex): **$4.13** | `1×` `gemini-3.1-flash-image` ($2.95) + `2×` SVG/Charts | **~$7.08 / mo** | **YES** (~$2.92 buffer) |
| **4** | **High-Intelligence Text + 3 Cloudflare Free Images** | `gemini-4-hydrogen` / `3.8-flash` (Flex): **$4.13** | `3×` Workers AI `@cf/black-forest-labs/flux-1-schnell` (10K free Neurons/day): **$0.00** | **~$4.13 / mo** | **YES** (~$5.87 buffer) |
| **5** | `gemini-3.1-flash-image` for all 3 + Flash/Hydrogen | $1.16 – $4.13 | `3×` `gemini-3.1-flash-image` (`1K` @ $0.067): **$8.84** | **$10.00 – $12.97 / mo** | **NO / Risky** (hits/exceeds $10) |
| **6** | `gemini-3-pro-image` for all 3 | $1.16 – $4.13 | `3×` `gemini-3-pro-image` (`1K` @ $0.134): **$17.69** | **$18.85 – $21.82 / mo** | **NO** (exceeds $10) |

### Cloudflare & Telegram Free Tier Quota Summary (at 10 Posts/Week)

| Resource | Usage (~1–2 Posts/Day) | Free Tier Limit | Usage % |
| :--- | :--- | :--- | :--- |
| **Cloudflare Workflows** | ~40–50 steps/day | 3,000 steps/day (100 concurrent, 100 MB state/instance) | **< 2%** |
| **Cloudflare R2 Storage** | ~33 MB/month | 10 GB/month, 1M Class A writes/month | **~0.3% / mo** |
| **Cloudflare D1 & Workers** | ~50 req/day, <0.5 MB/mo | 100K req/day, 5 GB D1 (5M reads/day) | **< 0.1%** |
| **Telegram Bot API** | ~10–15 msg/day | Free unlimited webhooks | **PASS** |

---

## 5. Decisions to Confirm Before Building

1. **Publishing storage**: Go with **Cloudflare D1 + R2** (instant preview/publish, recommended) or **GitHub PR + Docusaurus rebuild**?
2. **Approval workflow**: Save as **Draft with Telegram preview + Publish button** (recommended), or auto-publish live immediately?
3. **Blog organization**: Should Telegram-generated posts appear in a new tab/category alongside your 14 roadmap guides (e.g., `"Research & Field Notes"`), or be auto-assigned into Levels 1–4?
4. **Language**: Always write in **English** (matching your current 14 guides), or match the language of the post/caption you send (English / Vietnamese)?
