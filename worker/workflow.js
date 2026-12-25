import { WorkflowEntrypoint } from 'cloudflare:workers';
import {
  callGeminiImage,
  callGeminiText,
  callGeminiVision,
} from './gemini.js';
import {
  renderDataChartSvg,
  renderFallbackArchitectureSvg,
  sanitizeAndValidateSvg,
} from './charts.js';
import { escapeTelegramHtml, sendMessage } from './telegram.js';
import { signTempAssetQuery } from './signing.js';

const DEFAULT_TEXT_MODEL = 'gemini-3.8-flash';
const DEFAULT_IMAGE_MODEL = 'gemini-3.1-flash-image';
const DEFAULT_INLINE_IMAGE_MODEL = 'gemini-3.1-flash-lite-image';

function countWords(text) {
  const clean = String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`|\-[\]()]/g, ' ')
    .trim();
  if (!clean) {
    return 0;
  }
  return clean.split(/\s+/).filter(Boolean).length;
}

function trimChar(str, ch) {
  let start = 0;
  let end = str.length;
  while (start < end && str[start] === ch) start += 1;
  while (end > start && str[end - 1] === ch) end -= 1;
  return str.slice(start, end);
}

function slugify(value) {
  const raw = String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
  const clean = trimChar(raw, '-');
  return clean || `research-post-${Date.now()}`;
}

function extensionFromMime(mimeType) {
  const lower = String(mimeType || '').toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  return 'jpg';
}

function formatDateLabel(date = new Date()) {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function stripAngleBracketTags(input) {
  let out = '';
  let inTag = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '<') {
      inTag = true;
      out += ' ';
    } else if (ch === '>' && inTag) {
      inTag = false;
    } else if (!inTag) {
      out += ch;
    }
  }
  return out;
}

function stripHtmlToText(html) {
  const withoutBlocks = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ');
  return stripAngleBracketTags(withoutBlocks)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaTags(html) {
  const tags = {};
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch) {
    tags.title = stripHtmlToText(titleMatch[1]);
  }
  const lower = html.toLowerCase();
  let pos = 0;
  while (pos < lower.length) {
    const start = lower.indexOf('<meta', pos);
    if (start === -1) break;
    const after = lower[start + 5];
    if (!after || !' \t\r\n'.includes(after)) {
      pos = start + 5;
      continue;
    }
    const end = lower.indexOf('>', start + 6);
    if (end === -1) break;
    const attrs = html.slice(start + 6, end);
    const nameMatch = attrs.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i);
    const contentMatch = attrs.match(/content\s*=\s*["']([^"']*)["']/i);
    if (nameMatch && contentMatch) {
      tags[nameMatch[1].toLowerCase()] = contentMatch[1];
    }
    pos = end + 1;
  }
  return tags;
}

async function fetchLightweightMetadata(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; HarryTranBlogAgent/1.0; +https://tranngoctan.io.vn)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    const html = await res.text();
    const meta = extractMetaTags(html);
    const ogTitle = meta['og:title'] || meta['twitter:title'] || meta.title || '';
    const ogDesc =
      meta['og:description'] || meta['twitter:description'] || meta.description || '';
    const bodyText = stripHtmlToText(html);
    const combined = [ogTitle, ogDesc, bodyText.slice(0, 6000)].filter(Boolean).join('\n\n');
    const looksBlocked =
      res.status === 401 ||
      res.status === 403 ||
      res.status === 999 ||
      /log\s*in|sign\s*in|authwall|checkpoint|security check|join linkedin/i.test(
        `${ogTitle} ${bodyText.slice(0, 1200)}`,
      );
    return {
      status: res.status,
      title: ogTitle,
      description: ogDesc,
      text: combined,
      looksBlocked,
    };
  } catch (error) {
    return {
      status: 0,
      title: '',
      description: '',
      text: '',
      looksBlocked: true,
      error: error?.message || 'Fetch failed',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function putR2Json(bucket, key, value) {
  await bucket.put(key, JSON.stringify(value, null, 2), {
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
  });
}

async function getR2Json(bucket, key) {
  const obj = await bucket.get(key);
  if (!obj) {
    throw new Error(`Missing R2 JSON object: ${key}`);
  }
  return obj.json();
}

async function putR2Text(bucket, key, text, contentType = 'text/markdown; charset=utf-8') {
  await bucket.put(key, text, {
    httpMetadata: { contentType },
  });
}

async function getR2Text(bucket, key) {
  const obj = await bucket.get(key);
  if (!obj) {
    throw new Error(`Missing R2 text object: ${key}`);
  }
  return obj.text();
}

function parseJsonStrict(raw) {
  let cleaned = String(raw || '')
    .replace(/^```(?:json)?\s*/i, '')
    .trim();
  if (cleaned.endsWith('```')) {
    cleaned = cleaned.slice(0, -3).trimEnd();
  }
  return JSON.parse(cleaned);
}

const BLUEPRINT_SCHEMA = {
  type: 'object',
  properties: {
    slug: { type: 'string' },
    title: { type: 'string' },
    subtitle: { type: 'string' },
    excerpt: { type: 'string' },
    tags: { type: 'array', items: { type: 'string' } },
    sourceName: { type: 'string' },
    sourceRepo: { type: 'string' },
    coverPrompt: { type: 'string' },
    inlineVisuals: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          slot: { type: 'string', enum: ['visual_1', 'visual_2'] },
          type: { type: 'string', enum: ['picture', 'diagram', 'chart'] },
          caption: { type: 'string' },
          imagePrompt: { type: 'string' },
          diagramPrompt: { type: 'string' },
          diagramNodes: { type: 'array', items: { type: 'string' } },
          chartSpec: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              subtitle: { type: 'string' },
              unit: { type: 'string' },
              sourceNote: { type: 'string' },
              bars: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    value: { type: 'number' },
                    displayValue: { type: 'string' },
                    highlight: { type: 'boolean' },
                  },
                  required: ['label', 'value'],
                },
              },
            },
            required: ['title', 'subtitle', 'bars'],
          },
        },
        required: ['slot', 'type', 'caption'],
      },
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          index: { type: 'integer' },
          heading: { type: 'string' },
          subheadings: { type: 'array', items: { type: 'string' } },
          keyPoints: { type: 'array', items: { type: 'string' } },
          targetWords: { type: 'integer' },
          visualSlot: { type: 'string', enum: ['visual_1', 'visual_2', 'none'] },
        },
        required: ['index', 'heading', 'subheadings', 'keyPoints', 'targetWords', 'visualSlot'],
      },
    },
  },
  required: [
    'slug',
    'title',
    'subtitle',
    'excerpt',
    'tags',
    'sourceName',
    'coverPrompt',
    'inlineVisuals',
    'sections',
  ],
};

export class BlogGenerationWorkflow extends WorkflowEntrypoint {
  async notify(chatId, htmlText) {
    try {
      await sendMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, htmlText);
    } catch (err) {
      console.error('Telegram notify failed:', err?.message || err);
    }
  }

  async extractFromMediaRecords(jobId, mediaRows, userNotes) {
    const siteOrigin = (this.env.SITE_ORIGIN || 'https://tranngoctan.io.vn').replace(/\/$/, '');
    const imageInputs = [];
    const captions = [];

    for (const row of mediaRows) {
      const qs = await signTempAssetQuery(this.env.TELEGRAM_WEBHOOK_SECRET, row.r2_key, 3600);
      imageInputs.push({
        uri: `${siteOrigin}/api/blog/assets/${row.r2_key}?${qs}`,
        mimeType: row.mime_type || 'image/jpeg',
      });
      if (row.caption) {
        captions.push(row.caption);
      }
    }

    const combinedNotes = [userNotes, ...captions].filter(Boolean).join('\n');
    const prompt = [
      'Analyze the attached screenshot(s) of a social post, article, diagram, or web page.',
      'Extract:',
      '1. Verbatim text, headlines, author/organization name, and handle if visible.',
      '2. Every concrete metric, benchmark, tool, framework, or URL mentioned.',
      '3. The core technical thesis and any comments/context visible.',
      combinedNotes ? `Additional user notes/instructions:\n${combinedNotes}` : '',
      'Return a clear, structured Markdown extraction.',
    ]
      .filter(Boolean)
      .join('\n\n');

    const { text } = await callGeminiVision({
      apiKey: this.env.GEMINI_API_KEY,
      model: this.env.GEMINI_TEXT_MODEL || DEFAULT_TEXT_MODEL,
      prompt,
      imageInputs,
      thinkingLevel: 'low',
      maxOutputTokens: 4096,
    });

    return {
      extractedText: text,
      userNotes: combinedNotes,
      sourceType: 'screenshot',
    };
  }

  async run(event, step) {
    const payload = event.payload || {};
    const {
      jobId,
      chatId,
      inputType = 'url',
      inputUrl = '',
      inputText = '',
      mediaGroupId = null,
    } = payload;

    const textModel = this.env.GEMINI_TEXT_MODEL || DEFAULT_TEXT_MODEL;
    const imageModel = this.env.GEMINI_IMAGE_MODEL || DEFAULT_IMAGE_MODEL;
    const inlineImageModel =
      this.env.GEMINI_INLINE_IMAGE_MODEL || DEFAULT_INLINE_IMAGE_MODEL;
    const siteOrigin = (this.env.SITE_ORIGIN || 'https://tranngoctan.io.vn').replace(/\/$/, '');

    try {
      // If part of a Telegram photo album, wait 5 seconds (0 ms CPU) so all photos arrive
      if (mediaGroupId) {
        await step.sleep('collect-album', '5 seconds');
      }

      // Step 1: Ingest source (URL / Facebook / LinkedIn / Screenshots / Text)
      const ingestResult = await step.do('ingest-source', async () => {
        await this.env.DB.prepare(
          "UPDATE jobs SET status = 'running', updated_at = datetime('now') WHERE id = ?",
        )
          .bind(jobId)
          .run();

        const mediaRes = await this.env.DB.prepare(
          'SELECT r2_key, mime_type, caption FROM job_media WHERE job_id = ? ORDER BY id ASC',
        )
          .bind(jobId)
          .all();
        const mediaRows = mediaRes?.results || [];

        const sourceKey = `tmp/${jobId}/source.json`;

        if (mediaRows.length > 0) {
          const vision = await this.extractFromMediaRecords(jobId, mediaRows, inputText);
          await putR2Json(this.env.BLOG_BUCKET, sourceKey, {
            inputType: 'screenshot',
            inputUrl,
            userNotes: vision.userNotes,
            extractedText: vision.extractedText,
          });
          return { needsScreenshot: false, sourceKey };
        }

        if (inputType === 'facebook' || inputType === 'linkedin') {
          const meta = await fetchLightweightMetadata(inputUrl);
          const meaningfulLength = (meta.description || '').length + (meta.title || '').length;
          if (meta.looksBlocked || (meaningfulLength < 220 && meta.text.length < 400)) {
            await this.env.DB.prepare(
              "UPDATE jobs SET status = 'awaiting_screenshot', updated_at = datetime('now') WHERE id = ?",
            )
              .bind(jobId)
              .run();
            return { needsScreenshot: true, sourceKey };
          }
          await putR2Json(this.env.BLOG_BUCKET, sourceKey, {
            inputType,
            inputUrl,
            userNotes: inputText,
            extractedText: meta.text,
          });
          return { needsScreenshot: false, sourceKey };
        }

        if (inputType === 'url' && inputUrl) {
          let extractedText = '';
          let urlSources = [];
          try {
            const urlRes = await callGeminiText({
              apiKey: this.env.GEMINI_API_KEY,
              model: textModel,
              input: `Read and extract the full technical substance, key arguments, benchmarks, code patterns, and metadata from this URL: ${inputUrl}\n\n${inputText ? `User notes: ${inputText}` : ''}`,
              tools: [{ type: 'url_context' }],
              thinkingLevel: 'low',
              maxOutputTokens: 4096,
            });
            extractedText = urlRes.text;
            urlSources = urlRes.sources || [];
          } catch {
            // Fall back to lightweight HTTP fetch below
          }

          if (!extractedText || extractedText.length < 250) {
            const fetched = await fetchLightweightMetadata(inputUrl);
            extractedText = fetched.text || inputText || inputUrl;
          }

          await putR2Json(this.env.BLOG_BUCKET, sourceKey, {
            inputType: 'url',
            inputUrl,
            userNotes: inputText,
            extractedText,
            urlSources,
          });
          return { needsScreenshot: false, sourceKey };
        }

        await putR2Json(this.env.BLOG_BUCKET, sourceKey, {
          inputType: 'text',
          inputUrl: '',
          userNotes: inputText,
          extractedText: inputText,
        });
        return { needsScreenshot: false, sourceKey };
      });

      let sourceKey = ingestResult.sourceKey;

      // Pause & wait for screenshot/pasted text if Facebook or LinkedIn blocked access
      if (ingestResult.needsScreenshot) {
        await step.do('ask-user-screenshot', async () => {
          const platform = inputType === 'linkedin' ? 'LinkedIn' : 'Facebook';
          await this.notify(
            chatId,
            `🔒 <b>${platform} blocked automated access</b> for:\n<code>${escapeTelegramHtml(inputUrl)}</code>\n\nReply here with <b>1 or more screenshots</b> (or paste the post text) and I will continue researching &amp; writing.`,
          );
          return { prompted: true };
        });

        const fallbackEvent = await step.waitForEvent('wait-for-screenshot', {
          type: 'user-screenshot',
          timeout: '24 hours',
        });

        const resumePayload = fallbackEvent?.payload || {};
        if (resumePayload.mediaGroupId) {
          await step.sleep('collect-fallback-album', '5 seconds');
        }

        const fallbackIngest = await step.do('ingest-fallback-source', async () => {
          await this.env.DB.prepare(
            "UPDATE jobs SET status = 'running', updated_at = datetime('now') WHERE id = ?",
          )
            .bind(jobId)
            .run();

          const mediaRes = await this.env.DB.prepare(
            'SELECT r2_key, mime_type, caption FROM job_media WHERE job_id = ? ORDER BY id ASC',
          )
            .bind(jobId)
            .all();
          const mediaRows = mediaRes?.results || [];

          if (mediaRows.length > 0) {
            const vision = await this.extractFromMediaRecords(
              jobId,
              mediaRows,
              [inputText, resumePayload.caption].filter(Boolean).join('\n'),
            );
            await putR2Json(this.env.BLOG_BUCKET, sourceKey, {
              inputType,
              inputUrl,
              userNotes: vision.userNotes,
              extractedText: vision.extractedText,
            });
          } else {
            const pasted = resumePayload.pastedText || inputText || inputUrl;
            await putR2Json(this.env.BLOG_BUCKET, sourceKey, {
              inputType,
              inputUrl,
              userNotes: inputText,
              extractedText: pasted,
            });
          }
          return { sourceKey };
        });

        sourceKey = fallbackIngest.sourceKey;
      }

      // Step 2: Deep Grounded Research (google_search enabled ONLY in this step)
      const researchInfo = await step.do('deep-research', async () => {
        await this.notify(chatId, '🔍 Researching topic deeply with Google Search...');
        const source = await getR2Json(this.env.BLOG_BUCKET, sourceKey);

        const researchPrompt = `You are a practical tech writer and experienced practitioner preparing a research brief for a clear, engaging, easy-to-read 3,000–5,000 word blog post.

SOURCE MATERIAL:
Type: ${source.inputType}
URL: ${source.inputUrl || 'N/A (screenshot/notes)'}
User Notes: ${source.userNotes || 'None'}
Extracted Content:
${source.extractedText}

TASK:
Run focused Google Search queries (aim for 6 to 12 targeted searches—never excessive) to gather:
1. Official docs, real-world stories, and clear plain-English explanations of how this actually works.
2. Concrete examples, practical use cases, and relatable analogies that make complex ideas easy to grasp.
3. Real numbers, benchmarks, adoption stats, or pricing/cost comparisons suitable for a simple comparison table AND a clear bar chart.
4. Honest trade-offs, common mistakes teams make, and real-world limitations (2025–2026 context).
5. Verified source URLs and titles for every claim.

Output a clear, practical Markdown research brief with explicit URL citations and a dedicated "Quantitative Benchmarks & Metrics" section.`;

        const { text, sources } = await callGeminiText({
          apiKey: this.env.GEMINI_API_KEY,
          model: textModel,
          input: researchPrompt,
          tools: [{ type: 'google_search' }],
          thinkingLevel: 'medium',
          maxOutputTokens: 8192,
        });

        const researchKey = `tmp/${jobId}/research.md`;
        const citationsKey = `tmp/${jobId}/citations.json`;
        const mergedSources = [...(source.urlSources || []), ...(sources || [])];

        await putR2Text(this.env.BLOG_BUCKET, researchKey, text);
        await putR2Json(this.env.BLOG_BUCKET, citationsKey, mergedSources);

        return { researchKey, citationsKey, citationCount: mergedSources.length };
      });

      // Step 3: Master Blueprint & Visual Plan (Flex inference, NO google_search)
      const blueprintInfo = await step.do('create-blueprint', async () => {
        const source = await getR2Json(this.env.BLOG_BUCKET, sourceKey);
        const research = await getR2Text(this.env.BLOG_BUCKET, researchInfo.researchKey);

        const blueprintPrompt = `Create a structured JSON blueprint for a clear, conversational, easy-to-read 3,000–5,000 word blog post written in plain English (like a smart practitioner explaining a topic over coffee—not an academic paper).

SOURCE SUMMARY:
${source.extractedText.slice(0, 3500)}

RESEARCH DOSSIER:
${research.slice(0, 14000)}

REQUIREMENTS:
- "slug": lowercase kebab-case ASCII slug (max 55 chars, no leading numbers).
- "title": catchy, natural, plain-English title (avoid stiff corporate/academic buzzwords).
- "subtitle": friendly 1-sentence hook explaining what the reader will learn.
- "excerpt": clear, inviting 2-sentence card summary for the blog index.
- "tags": 3 to 4 crisp tags without a leading "#". Put 1 to 2 matching core categories from ["AI", "Course", "Personal Finance", "Software Development", "Agile", "Project Management", "AI Agents"] first, followed by 1 to 2 specific topic tags.
- "sourceName": human-readable name of the source topic/article/post.
- "sourceRepo": clean domain or handle (e.g., "arxiv.org", "github.com/org/repo", "LinkedIn Field Note", or "Tech Field Note").
- "coverPrompt": detailed visual art-direction prompt for a 16:9 modern editorial tech cover illustration in deep navy (#081226), cobalt blue (#2563eb), cyan (#38bdf8), and clean warm lighting—NO text, NO letters, NO watermarks in the image.
- "inlineVisuals": EXACTLY 2 items (with "slot": "visual_1" and "slot": "visual_2"). Choose the best 2 visual formats for this specific topic—they CAN BOTH BE "picture" (giving 3 pictures total with the cover!), or any mix of "picture", "diagram", and "chart":
  * Use type: "picture" when a clean conceptual editorial illustration, scene, or metaphor makes the section intuitive and engaging (provide "imagePrompt" — 16:9 editorial art direction, zero text/words/letters/watermarks).
  * Use type: "diagram" ONLY when a step-by-step flow or system architecture genuinely clarifies the section (provide "diagramPrompt" and 4 concise "diagramNodes").
  * Use type: "chart" ONLY when real verified numbers exist in the research brief (provide "chartSpec" built strictly from real numbers—never invent statistics; if strong numbers aren't available, choose "picture" instead).
  * Every item must include a clear "caption".
- "sections": EXACTLY 6 approachable sections covering:
  1. What's Going On & Why It Matters
  2. How It Actually Works (Without the Jargon) (visualSlot: "visual_1")
  3. Under the Hood: Real-World Patterns & Examples
  4. Real-World Impact, Trade-Offs & Numbers (visualSlot: "visual_2")
  5. Common Pitfalls & Honest Limitations
  6. Practical Playbook & Key Takeaways
  Each section must have targetWords between 520 and 680 (total 3,200–4,500 words, strictly within 3,000–5,000 words).`;

        const { text } = await callGeminiText({
          apiKey: this.env.GEMINI_API_KEY,
          model: textModel,
          input: blueprintPrompt,
          serviceTier: 'flex',
          thinkingLevel: 'low',
          responseSchema: BLUEPRINT_SCHEMA,
          maxOutputTokens: 6144,
        });

        const blueprint = parseJsonStrict(text);
        let candidateSlug = slugify(blueprint.slug || blueprint.title);
        const existing = await this.env.DB.prepare('SELECT id FROM posts WHERE slug = ?')
          .bind(candidateSlug)
          .first();
        if (existing) {
          candidateSlug = `${candidateSlug.slice(0, 48)}-${Date.now().toString(36).slice(-5)}`;
        }
        blueprint.slug = candidateSlug;

        // Ensure valid inlineVisuals and section visual slots
        if (!Array.isArray(blueprint.inlineVisuals) || blueprint.inlineVisuals.length < 2) {
          blueprint.inlineVisuals = [
            {
              slot: 'visual_1',
              type: 'picture',
              caption: `Visualizing ${blueprint.title}`,
              imagePrompt: `${blueprint.coverPrompt} — focused conceptual scene showing the core workflow in action`,
            },
            {
              slot: 'visual_2',
              type: 'picture',
              caption: `Key tradeoffs and real-world takeaways for ${blueprint.sourceName || blueprint.title}`,
              imagePrompt: `${blueprint.coverPrompt} — balanced visual metaphor of scalability, speed, and reliability`,
            },
          ];
        } else {
          blueprint.inlineVisuals = blueprint.inlineVisuals.slice(0, 2).map((v, idx) => ({
            ...v,
            slot: idx === 0 ? 'visual_1' : 'visual_2',
          }));
        }

        if (Array.isArray(blueprint.sections) && blueprint.sections.length > 0) {
          const hasV1 = blueprint.sections.some((s) => s.visualSlot === 'visual_1');
          const hasV2 = blueprint.sections.some((s) => s.visualSlot === 'visual_2');
          if (!hasV1 && blueprint.sections[1]) {
            blueprint.sections[1].visualSlot = 'visual_1';
          }
          if (!hasV2 && blueprint.sections[3]) {
            blueprint.sections[3].visualSlot = 'visual_2';
          }
        }

        const blueprintKey = `tmp/${jobId}/blueprint.json`;
        await putR2Json(this.env.BLOG_BUCKET, blueprintKey, blueprint);

        return {
          blueprintKey,
          slug: blueprint.slug,
          sectionCount: blueprint.sections.length,
        };
      });

      // Step 4: Section-by-Section Drafting (Flex inference, NO google_search)
      await step.do('notify-drafting-start', async () => {
        await this.notify(
          chatId,
          `✍️ Drafting 3,000–5,000 word deep dive across <b>${blueprintInfo.sectionCount}</b> sections...`,
        );
        return { notified: true };
      });

      const sectionResults = [];
      const rollingSummaries = [];

      for (let i = 0; i < blueprintInfo.sectionCount; i += 1) {
        const secMeta = await step.do(`write-section-${i}`, async () => {
          const blueprint = await getR2Json(this.env.BLOG_BUCKET, blueprintInfo.blueprintKey);
          const research = await getR2Text(this.env.BLOG_BUCKET, researchInfo.researchKey);
          const section = blueprint.sections[i];
          const priorContext =
            rollingSummaries.length > 0
              ? rollingSummaries.map((s, idx) => `Section ${idx + 1}: ${s}`).join('\n')
              : 'None yet (this is the opening section).';

          const sectionPrompt = `Write Section ${i + 1} of ${blueprint.sections.length} for the blog post "${blueprint.title}".

SECTION SPECIFICATION:
Heading: ## ${i + 1}. ${section.heading}
Suggested Subheadings (###): ${(section.subheadings || []).join(', ')}
Key Points to Cover:
${(section.keyPoints || []).map((kp) => `- ${kp}`).join('\n')}
Target Length: ${Math.min(720, Math.max(500, section.targetWords || 600))} words (keep strictly between 500 and 700 words, never exceeding 750 words, so the complete post stays within 3,000–5,000 words).

PREVIOUS SECTIONS COVERED (do NOT repeat these; flow naturally from them):
${priorContext}

GROUNDED RESEARCH BRIEF:
${research.slice(0, 12000)}

TONE & WRITING STYLE (VERY IMPORTANT):
- Write in a **casual, conversational, easy-to-understand tone**—like a sharp tech leader explaining something interesting to a smart friend over coffee.
- Use "you" and "we" naturally, keep paragraphs short (2–4 sentences max), and use plain English with everyday analogies whenever introducing a complex concept.
- **Avoid stiff academic or buzzword-heavy phrasing**: no words like "pathologies", "operationalizing", "substrate", "continuum", "paradigm shift", "multimodal topologies", or long intimidating sentences.
- Start directly with: ## ${i + 1}. ${section.heading}
- Break things up with friendly ### subheadings, bullet lists, and a simple Markdown comparison table where helpful.
- **NEVER draw ASCII art, box-and-arrow text diagrams, or use plain unlabeled code fences (\`\`\`)**: if you want to show a flow, timeline, or comparison, use a Markdown table or numbered bullet list instead. Only use fenced code blocks (always with a real language tag like \`json\`, \`yaml\`, \`python\`, \`javascript\`, or \`bash\`) for actual executable code or configuration files.
- Include one punchy \`> **Key Takeaway:** ...\` blockquote callout in this section.
- Cite real URLs inline as Markdown links \`[Source Name](https://...)\` drawn strictly from the research brief. Never invent URLs.
- Do NOT insert image markdown tags—those will be injected automatically.`;

          const { text } = await callGeminiText({
            apiKey: this.env.GEMINI_API_KEY,
            model: textModel,
            input: sectionPrompt,
            serviceTier: 'flex',
            thinkingLevel: 'low',
            maxOutputTokens: 2400,
          });

          const sectionKey = `tmp/${jobId}/section-${i}.md`;
          await putR2Text(this.env.BLOG_BUCKET, sectionKey, text.trim());

          const wc = countWords(text);
          const lines = text.split('\n');
          let startIdx = 0;
          if (lines[0] && lines[0].startsWith('#')) {
            const hashEnd = lines[0].search(/[^#]/);
            if (hashEnd > 0 && (lines[0][hashEnd] === ' ' || lines[0][hashEnd] === '\t')) {
              startIdx = 1;
              while (startIdx < lines.length && lines[startIdx].trim() === '') {
                startIdx += 1;
              }
            }
          }
          const firstPara = lines
            .slice(startIdx)
            .join('\n')
            .split(/\n\n+/)[0]
            ?.slice(0, 180)
            .replace(/\s+/g, ' ')
            .trim();

          return {
            index: i,
            key: sectionKey,
            wordCount: wc,
            visualSlot: section.visualSlot || 'none',
            summary: `${section.heading} — ${firstPara || 'covered'}`,
          };
        });

        sectionResults.push(secMeta);
        rollingSummaries.push(secMeta.summary);
      }

      // Word-count gate: expand up to 2 shortest sections if total < 3,000 words
      let totalWords = sectionResults.reduce((acc, s) => acc + s.wordCount, 0);
      if (totalWords < 3000) {
        const sortedByShort = [...sectionResults].sort((a, b) => a.wordCount - b.wordCount);
        const toExpand = sortedByShort.slice(0, 2);

        for (const target of toExpand) {
          if (totalWords >= 3000) break;
          const expanded = await step.do(`expand-section-${target.index}`, async () => {
            const existingMd = await getR2Text(this.env.BLOG_BUCKET, target.key);
            const research = await getR2Text(this.env.BLOG_BUCKET, researchInfo.researchKey);
            const needed = Math.max(350, Math.min(750, 3300 - totalWords + 200));

            const expandPrompt = `Expand the following blog section by adding ~${needed} more words in the same casual, conversational, easy-to-understand tone (e.g., a relatable real-world example, a simple "what this looks like in practice" walkthrough, or a quick pros/cons checklist) grounded in the research brief. Never draw ASCII art or text diagrams inside code blocks (only use fenced code blocks with a real language tag for actual code or config; use Markdown tables or numbered lists for flows). Avoid academic jargon, keep paragraphs short, keep the exact opening ## heading, and preserve all existing accurate content.

CURRENT SECTION:
${existingMd}

RESEARCH DOSSIER EXCERPT:
${research.slice(0, 8000)}

Return the complete expanded section Markdown.`;

            const { text } = await callGeminiText({
              apiKey: this.env.GEMINI_API_KEY,
              model: textModel,
              input: expandPrompt,
              serviceTier: 'flex',
              thinkingLevel: 'low',
              maxOutputTokens: 3800,
            });

            await putR2Text(this.env.BLOG_BUCKET, target.key, text.trim());
            const newWc = countWords(text);
            return { index: target.index, wordCount: newWc };
          });

          const delta = expanded.wordCount - target.wordCount;
          target.wordCount = expanded.wordCount;
          totalWords += delta;
        }
      }

      // Step 5: Visual Pipeline (1 Cover Picture + 2 Flexible Inline Visuals: picture | diagram | chart)
      await step.do('notify-visuals-start', async () => {
        await this.notify(chatId, '🎨 Generating 3 custom visuals (cover + 2 inline figures)...');
        return { notified: true };
      });

      const coverInfo = await step.do('generate-cover-image', async () => {
        const blueprint = await getR2Json(this.env.BLOG_BUCKET, blueprintInfo.blueprintKey);
        const prompt = `${blueprint.coverPrompt}. Editorial high-tech digital illustration, 16:9 composition, deep navy blue and luminous cobalt cyan palette, crisp geometric depth, studio lighting, zero text, no words, no letters, no watermarks.`;

        const imageRes = await callGeminiImage({
          apiKey: this.env.GEMINI_API_KEY,
          model: imageModel,
          prompt,
          aspectRatio: '16:9',
          imageSize: '1K',
          mimeType: 'image/jpeg',
        });

        const ext = extensionFromMime(imageRes.contentType);
        const coverKey = `img/covers/${blueprint.slug}.${ext}`;

        await this.env.BLOG_BUCKET.put(
          coverKey,
          imageRes.stream ? imageRes.stream : imageRes.bytes,
          {
            httpMetadata: {
              contentType: imageRes.contentType,
              cacheControl: 'public, max-age=31536000, immutable',
            },
          },
        );

        return { coverKey, contentType: imageRes.contentType };
      });

      const inlineResults = [];
      for (let idx = 0; idx < 2; idx += 1) {
        const visResult = await step.do(`generate-inline-visual-${idx}`, async () => {
          const blueprint = await getR2Json(this.env.BLOG_BUCKET, blueprintInfo.blueprintKey);
          const vis = blueprint.inlineVisuals?.[idx] || {
            slot: idx === 0 ? 'visual_1' : 'visual_2',
            type: 'picture',
            caption: blueprint.title,
            imagePrompt: blueprint.coverPrompt,
          };
          const slotName = idx === 0 ? 'visual_1' : 'visual_2';
          const visNum = idx + 1;

          if (vis.type === 'chart' && vis.chartSpec && Array.isArray(vis.chartSpec.bars) && vis.chartSpec.bars.length > 0) {
            const r2Key = `img/charts/${blueprint.slug}-visual-${visNum}.svg`;
            const chartSvg = renderDataChartSvg(vis.chartSpec);
            await putR2Text(this.env.BLOG_BUCKET, r2Key, chartSvg, 'image/svg+xml; charset=utf-8');
            return { slot: slotName, type: 'chart', r2Key, caption: vis.caption || vis.chartSpec.title };
          }

          if (vis.type === 'diagram') {
            const r2Key = `img/diagrams/${blueprint.slug}-visual-${visNum}.svg`;
            const svgPrompt = `Generate a clean, easy-to-read diagram as valid standalone SVG code.

TOPIC: ${blueprint.title}
DIAGRAM SPECIFICATION:
${vis.diagramPrompt || vis.caption}

STRICT SVG REQUIREMENTS:
- Root element: <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 580" width="1100" height="580">
- Dark theme background: #070d1a rounded rect (rx="18"), card fills #0f172a or #111c33, strokes #1e3a8a or #2563eb, accents #38bdf8, text #f8fafc and #94a3b8.
- Include a clear plain-English title at top-left, 4–6 clean blocks, directional arrows with <polygon> arrowheads, and zero overlapping text.
- Use standard system sans/monospace fonts, NO <script>, NO <foreignObject>, NO external URLs.
- Output ONLY raw SVG markup.`;

            const { text: rawSvg } = await callGeminiText({
              apiKey: this.env.GEMINI_API_KEY,
              model: textModel,
              input: svgPrompt,
              serviceTier: 'flex',
              thinkingLevel: 'low',
              maxOutputTokens: 4096,
            });

            let check = sanitizeAndValidateSvg(rawSvg);
            if (!check.valid) {
              const { text: repairedSvg } = await callGeminiText({
                apiKey: this.env.GEMINI_API_KEY,
                model: textModel,
                input: `Fix this SVG so it is valid, self-contained XML with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 580">...</svg> and zero scripts. Error: ${check.reason}\n\n${rawSvg}`,
                serviceTier: 'flex',
                thinkingLevel: 'low',
                maxOutputTokens: 4096,
              });
              check = sanitizeAndValidateSvg(repairedSvg);
            }

            const finalSvg = check.valid
              ? check.svg
              : renderFallbackArchitectureSvg(vis.caption || blueprint.title, vis.diagramNodes);

            await putR2Text(this.env.BLOG_BUCKET, r2Key, finalSvg, 'image/svg+xml; charset=utf-8');
            return { slot: slotName, type: 'diagram', r2Key, caption: vis.caption || blueprint.title };
          }

          // Default / picture: generate a crisp 1K 16:9 editorial picture
          const picPrompt = `${vis.imagePrompt || vis.caption || blueprint.coverPrompt}. Clean modern editorial illustration, 16:9 widescreen composition, cohesive deep navy, cobalt blue, and warm accent lighting, clear focal subject, zero text, no words, no letters, no watermarks.`;
          const imageRes = await callGeminiImage({
            apiKey: this.env.GEMINI_API_KEY,
            model: inlineImageModel,
            prompt: picPrompt,
            aspectRatio: '16:9',
            imageSize: '1K',
            mimeType: 'image/jpeg',
          });

          const ext = extensionFromMime(imageRes.contentType);
          const r2Key = `img/figures/${blueprint.slug}-visual-${visNum}.${ext}`;

          await this.env.BLOG_BUCKET.put(
            r2Key,
            imageRes.stream ? imageRes.stream : imageRes.bytes,
            {
              httpMetadata: {
                contentType: imageRes.contentType,
                cacheControl: 'public, max-age=31536000, immutable',
              },
            },
          );

          return { slot: slotName, type: 'picture', r2Key, caption: vis.caption || blueprint.title };
        });

        inlineResults.push(visResult);
      }

      // Step 6: Assemble Final Markdown, Inject Visuals & Save Draft to D1 + R2
      const savedPost = await step.do('assemble-and-save', async () => {
        const source = await getR2Json(this.env.BLOG_BUCKET, sourceKey);
        const blueprint = await getR2Json(this.env.BLOG_BUCKET, blueprintInfo.blueprintKey);
        const citations = await getR2Json(this.env.BLOG_BUCKET, researchInfo.citationsKey);

        const visualBySlot = Object.fromEntries(inlineResults.map((v) => [v.slot, v]));
        const parts = [];
        for (const sec of sectionResults) {
          let secText = await getR2Text(this.env.BLOG_BUCKET, sec.key);
          const vis = visualBySlot[sec.visualSlot];
          if (vis) {
            secText = `${secText}\n\n![${vis.caption}](/api/blog/assets/${vis.r2Key})`;
          }
          parts.push(secText);
        }

        if (Array.isArray(citations) && citations.length > 0) {
          const uniqueCitations = [];
          const seen = new Set();
          for (const c of citations) {
            if (c?.url && !seen.has(c.url)) {
              seen.add(c.url);
              uniqueCitations.push(c);
            }
          }
          if (uniqueCitations.length > 0) {
            parts.push(
              `## References & Grounded Sources\n\n${uniqueCitations
                .slice(0, 20)
                .map((c, idx) => `${idx + 1}. [${c.title || c.url}](${c.url})`)
                .join('\n')}`,
            );
          }
        }

        const finalMarkdown = `${parts.join('\n\n---\n\n')}\n`;
        const finalWordCount = countWords(finalMarkdown);
        const readMinutes = Math.max(1, Math.ceil(finalWordCount / 220));
        const readTime = `${readMinutes} min read`;
        const markdownKey = `posts/${blueprint.slug}.md`;

        await putR2Text(this.env.BLOG_BUCKET, markdownKey, finalMarkdown);

        const maxRow = await this.env.DB.prepare(
          'SELECT MAX(CAST(number AS INTEGER)) AS max_num FROM posts',
        ).first();
        const nextNum = Math.max(14, Number(maxRow?.max_num) || 14) + 1;
        const numberLabel = String(nextNum).padStart(2, '0');
        const previewToken = crypto.randomUUID();
        const dateLabel = formatDateLabel(new Date());
        const tags = Array.isArray(blueprint.tags) ? blueprint.tags.slice(0, 4) : ['AI Research'];

        const visual1Key = inlineResults[0]?.r2Key || '';
        const visual2Key = inlineResults[1]?.r2Key || '';

        await this.env.DB.prepare(
          `INSERT INTO posts (
            number, slug, level, level_label, level_short,
            title, subtitle, excerpt,
            source_name, source_repo, source_url, source_type,
            date_label, word_count, read_time, tags_json,
            cover_key, diagram_key, chart_key, markdown_key,
            visual_count, status, preview_token, telegram_chat_id
          ) VALUES (?, ?, 5, 'Field Notes & Research', 'Research', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 3, 'draft', ?, ?)`,
        )
          .bind(
            numberLabel,
            blueprint.slug,
            blueprint.title,
            blueprint.subtitle,
            blueprint.excerpt,
            blueprint.sourceName || 'Field Research',
            blueprint.sourceRepo || '',
            source.inputUrl || '',
            source.inputType || 'url',
            dateLabel,
            finalWordCount,
            readTime,
            JSON.stringify(tags),
            coverInfo.coverKey,
            visual1Key,
            visual2Key,
            markdownKey,
            previewToken,
            String(chatId),
          )
          .run();

        await this.env.DB.prepare(
          "UPDATE jobs SET status = 'completed', post_slug = ?, updated_at = datetime('now') WHERE id = ?",
        )
          .bind(blueprint.slug, jobId)
          .run();

        // Best-effort cleanup of tmp objects for this job
        try {
          const listed = await this.env.BLOG_BUCKET.list({ prefix: `tmp/${jobId}/` });
          if (listed?.objects?.length > 0) {
            await this.env.BLOG_BUCKET.delete(listed.objects.map((o) => o.key));
          }
        } catch {
          // Ignore cleanup errors
        }

        return {
          slug: blueprint.slug,
          number: numberLabel,
          title: blueprint.title,
          wordCount: finalWordCount,
          readTime,
          previewToken,
          visualSummary: ['cover', ...inlineResults.map((v) => v.type)].join(' + '),
        };
      });

      // Step 7: Send Telegram Draft Preview + Publish / Regenerate / Delete Buttons
      await step.do('notify-telegram', async () => {
        const previewUrl = `${siteOrigin}/#blog/${savedPost.slug}?preview=${savedPost.previewToken}`;
        const msgHtml = [
          `✅ <b>Draft Ready (#${escapeTelegramHtml(savedPost.number)})</b>`,
          '',
          `<b>${escapeTelegramHtml(savedPost.title)}</b>`,
          `📝 <b>${savedPost.wordCount.toLocaleString()}</b> words • ⏱ ${escapeTelegramHtml(savedPost.readTime)} • 🎨 <b>3 visuals</b> (${escapeTelegramHtml(savedPost.visualSummary || 'cover + 2 inline')})`,
          '',
          `🔗 <a href="${previewUrl}">Open Private Draft Preview</a>`,
        ].join('\n');

        const sent = await sendMessage(this.env.TELEGRAM_BOT_TOKEN, chatId, msgHtml, {
          reply_markup: {
            inline_keyboard: [
              [{ text: '✅ Publish to Blog', callback_data: `pub:${savedPost.slug}` }],
              [
                { text: '🎨 Regenerate Cover', callback_data: `recov:${savedPost.slug}` },
                { text: '🗑️ Delete Draft', callback_data: `del:${savedPost.slug}` },
              ],
            ],
          },
        });

        if (sent?.message_id) {
          await this.env.DB.prepare('UPDATE posts SET telegram_message_id = ? WHERE slug = ?')
            .bind(sent.message_id, savedPost.slug)
            .run();
        }
        return { sent: true };
      });

      return savedPost;
    } catch (error) {
      const errMsg = error?.message || 'Unknown workflow error';
      try {
        await this.env.DB.prepare(
          "UPDATE jobs SET status = 'failed', error_message = ?, updated_at = datetime('now') WHERE id = ?",
        )
          .bind(errMsg.slice(0, 1000), jobId)
          .run();
      } catch {
        // Ignore DB error inside catch
      }

      await this.notify(
        chatId,
        `❌ <b>Blog generation failed</b> for job <code>${escapeTelegramHtml(jobId)}</code>:\n<code>${escapeTelegramHtml(errMsg.slice(0, 400))}</code>`,
      );
      throw error;
    }
  }
}
