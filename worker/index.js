import { BlogGenerationWorkflow } from './workflow.js';
import { callGeminiImage } from './gemini.js';
import {
  answerCallbackQuery,
  editMessageText,
  escapeTelegramHtml,
  sendMessage,
  streamTelegramFileToR2,
} from './telegram.js';
import { verifyTempAssetQuery } from './signing.js';

export { BlogGenerationWorkflow };

const MAX_BODY_BYTES = 16 * 1024;
const MAX_TELEGRAM_BODY_BYTES = 256 * 1024;
function isValidEmail(email) {
  if (typeof email !== 'string' || email.length < 3 || email.length > 254) {
    return false;
  }
  if (/\s/.test(email)) return false;
  const atIdx = email.indexOf('@');
  if (atIdx <= 0 || atIdx !== email.lastIndexOf('@')) return false;
  const domain = email.slice(atIdx + 1);
  const dotIdx = domain.lastIndexOf('.');
  return dotIdx > 0 && dotIdx < domain.length - 1;
}

const EMAIL_REGEX = { test: isValidEmail };

function getAllowedOrigins(env) {
  if (!env || typeof env.ALLOWED_ORIGINS !== 'string') {
    return [];
  }
  return env.ALLOWED_ORIGINS.split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function isAllowedOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) {
    return true;
  }

  let requestOrigin;
  try {
    requestOrigin = new URL(request.url).origin;
  } catch {
    return false;
  }

  if (origin === requestOrigin) {
    return true;
  }

  return getAllowedOrigins(env).includes(origin);
}

function corsHeaders(request, env, methods = 'POST, OPTIONS') {
  const headers = {
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };

  const origin = request.headers.get('Origin');
  if (origin && isAllowedOrigin(request, env)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

function jsonResponse(payload, status, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

async function readBoundedJson(request, limitBytes = MAX_BODY_BYTES) {
  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (!Number.isNaN(declaredLength) && declaredLength > limitBytes) {
      return { error: 'Request payload is too large.', status: 413 };
    }
  }

  if (!request.body) {
    return { error: 'Request body is required.', status: 400 };
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    let done = false;
    while (!done) {
      const chunkResult = await reader.read();
      done = chunkResult.done;
      if (chunkResult.value) {
        totalBytes += chunkResult.value.byteLength;
        if (totalBytes > limitBytes) {
          await reader.cancel();
          return { error: 'Request payload is too large.', status: 413 };
        }
        chunks.push(chunkResult.value);
      }
    }
  } catch {
    return { error: 'Unable to read request body.', status: 400 };
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder().decode(combined);
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { error: 'Request body must be a JSON object.', status: 400 };
    }
    return { data };
  } catch {
    return { error: 'Request body must be valid JSON.', status: 400 };
  }
}

function stripHeaderBreaks(value) {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function validateContactPayload(body) {
  const rawName = typeof body.name === 'string' ? stripHeaderBreaks(body.name) : '';
  const rawEmail = typeof body.email === 'string' ? stripHeaderBreaks(body.email) : '';
  const rawPhone = typeof body.phone === 'string' ? stripHeaderBreaks(body.phone) : '';
  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

  if (!rawName || rawName.length > 120) {
    return { error: 'Please provide your name (1-120 characters).' };
  }

  if (!rawEmail || rawEmail.length < 3 || rawEmail.length > 254 || !EMAIL_REGEX.test(rawEmail)) {
    return { error: 'Please provide a valid email address.' };
  }

  if (rawPhone.length > 40) {
    return { error: 'Phone number must be 40 characters or fewer.' };
  }

  if (!rawMessage || rawMessage.length > 5000) {
    return { error: 'Please enter a message (1-5000 characters).' };
  }

  return {
    name: rawName,
    email: rawEmail,
    phone: rawPhone,
    message: rawMessage,
  };
}

function buildEmailContent({ name, email, phone, message }) {
  const sentAt = new Date().toISOString();
  const phoneDisplay = phone || 'Not provided';
  const subject = `New Contact Inquiry from ${name}`;

  const text = [
    'New Contact Form Submission — tranngoctan.io.vn',
    '================================================',
    `Name:    ${name}`,
    `Email:   ${email}`,
    `Phone:   ${phoneDisplay}`,
    `Sent At: ${sentAt}`,
    '',
    'Message:',
    message,
    '',
    '---',
    'Reply directly to this email to respond to the sender.',
  ].join('\n');

  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safePhone = escapeHtml(phoneDisplay);
  const safeMessage = escapeHtml(message).replace(/\r?\n/g, '<br />');
  const safeSentAt = escapeHtml(sentAt);

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background-color:#f4f7fc;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
    <tr>
      <td style="padding:28px 32px;background:linear-gradient(125deg,#192b5b 0%,#1e40af 50%,#2563eb 100%);color:#ffffff;">
        <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#bfdbfe;">
          tranngoctan.io.vn · Contact Form
        </p>
        <h1 style="margin:0;font-size:22px;font-weight:800;line-height:1.25;color:#ffffff;">
          New Inquiry from ${safeName}
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:24px;">
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;width:96px;font-size:13px;font-weight:600;color:#475569;">Name</td>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;font-weight:600;">${safeName}</td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;width:96px;font-size:13px;font-weight:600;color:#475569;">Email</td>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:14px;"><a href="mailto:${safeEmail}" style="color:#1d4ed8;text-decoration:none;">${safeEmail}</a></td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;width:96px;font-size:13px;font-weight:600;color:#475569;">Phone</td>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;">${safePhone}</td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;width:96px;font-size:13px;font-weight:600;color:#475569;">Sent At</td>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:13px;color:#475569;">${safeSentAt}</td>
          </tr>
        </table>
        <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:18px 20px;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#1d4ed8;">Message</p>
          <p style="margin:0;font-size:14px;line-height:1.65;color:#1e293b;">${safeMessage}</p>
        </div>
        <p style="margin:20px 0 0;font-size:12px;color:#64748b;">
          Tip: Hit Reply in your email client to respond directly to ${safeName} (${safeEmail}).
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

async function handleContactRequest(request, env) {
  const headers = corsHeaders(request, env);

  if (request.method === 'OPTIONS') {
    if (!isAllowedOrigin(request, env)) {
      return jsonResponse({ ok: false, error: 'Origin not allowed.' }, 403, headers);
    }
    return new Response(null, { status: 204, headers });
  }

  if (request.method !== 'POST') {
    return jsonResponse(
      { ok: false, error: 'Method not allowed.' },
      405,
      { ...headers, Allow: 'POST, OPTIONS' },
    );
  }

  if (!isAllowedOrigin(request, env)) {
    return jsonResponse({ ok: false, error: 'Origin not allowed.' }, 403, headers);
  }

  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.toLowerCase().startsWith('application/json')) {
    return jsonResponse(
      { ok: false, error: 'Content-Type must be application/json.' },
      415,
      headers,
    );
  }

  const parsed = await readBoundedJson(request);
  if (parsed.error) {
    return jsonResponse({ ok: false, error: parsed.error }, parsed.status, headers);
  }

  const body = parsed.data;
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    console.log(JSON.stringify({ event: 'contact_honeypot_triggered' }));
    return jsonResponse({ ok: true }, 200, headers);
  }

  const validated = validateContactPayload(body);
  if (validated.error) {
    return jsonResponse({ ok: false, error: validated.error }, 400, headers);
  }

  if (!env?.EMAIL || typeof env.EMAIL.send !== 'function') {
    console.error(JSON.stringify({ event: 'contact_binding_missing' }));
    return jsonResponse(
      {
        ok: false,
        error:
          'Email service is temporarily unavailable. Please email tan.tran1992@outlook.com directly.',
      },
      503,
      headers,
    );
  }

  const toEmail = env.CONTACT_TO_EMAIL || 'tan.tran1992@outlook.com';
  const fromEmail = env.CONTACT_FROM_EMAIL || 'contact@tranngoctan.io.vn';
  const fromName = env.CONTACT_FROM_NAME || 'Harry Tran Website';
  const { subject, text, html } = buildEmailContent(validated);

  try {
    const result = await env.EMAIL.send({
      to: toEmail,
      from: { email: fromEmail, name: fromName },
      replyTo: { email: validated.email, name: validated.name },
      subject,
      text,
      html,
    });

    console.log(
      JSON.stringify({
        event: 'contact_email_sent',
        messageId: result?.messageId ?? null,
      }),
    );

    return jsonResponse(
      { ok: true, messageId: result?.messageId ?? null },
      200,
      headers,
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: 'contact_email_failed',
        code: error?.code ?? null,
        message: error?.message ?? 'Unknown error',
      }),
    );

    if (error?.code === 'E_RECIPIENT_NOT_ALLOWED') {
      return jsonResponse(
        {
          ok: false,
          error:
            'Email delivery is awaiting recipient verification. Please email tan.tran1992@outlook.com directly for now.',
        },
        503,
        headers,
      );
    }

    return jsonResponse(
      {
        ok: false,
        error:
          'Unable to send your message right now. Please try again or email tan.tran1992@outlook.com directly.',
      },
      502,
      headers,
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Blog Public & Preview API                                                  */
/* -------------------------------------------------------------------------- */

function mapDbPostToClient(row) {
  let tags = [];
  try {
    tags = JSON.parse(row.tags_json || '[]');
  } catch {
    tags = [];
  }

  return {
    id: `dyn-${row.id}`,
    number: row.number,
    slug: row.slug,
    level: Number(row.level) || 5,
    levelLabel: row.level_label || 'Field Notes & Research',
    levelShort: row.level_short || 'Research',
    title: row.title,
    subtitle: row.subtitle,
    excerpt: row.excerpt,
    sourceName: row.source_name || '',
    sourceRepo: row.source_repo || '',
    sourceUrl: row.source_url || '',
    date: row.date_label,
    wordCount: Number(row.word_count) || 0,
    readTime: row.read_time || '25 min read',
    tags: Array.isArray(tags) ? tags : [],
    coverImage: `/api/blog/assets/${row.cover_key}`,
    diagramImage: row.diagram_key ? `/api/blog/assets/${row.diagram_key}` : '',
    chartImage: row.chart_key ? `/api/blog/assets/${row.chart_key}` : '',
    markdownPath: `/api/blog/assets/${row.markdown_key}`,
    visualCount: Number(row.visual_count) || 3,
    isDraft: row.status !== 'published',
    isDynamic: true,
  };
}

async function handleBlogPostsRequest(request, env) {
  const headers = corsHeaders(request, env, 'GET, OPTIONS');

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, headers);
  }

  if (!env?.DB) {
    return jsonResponse({ ok: true, posts: [] }, 200, headers);
  }

  const url = new URL(request.url);
  const previewToken = (url.searchParams.get('preview') || '').trim();

  try {
    let result;
    if (previewToken) {
      result = await env.DB.prepare(
        `SELECT * FROM posts
         WHERE status = 'published' OR (status = 'draft' AND preview_token = ?)
         ORDER BY CAST(number AS INTEGER) DESC, id DESC`,
      )
        .bind(previewToken)
        .all();
    } else {
      result = await env.DB.prepare(
        `SELECT * FROM posts
         WHERE status = 'published'
         ORDER BY CAST(number AS INTEGER) DESC, id DESC`,
      ).all();
    }

    const posts = (result?.results || []).map(mapDbPostToClient);
    return jsonResponse({ ok: true, posts }, 200, {
      ...headers,
      'Cache-Control': previewToken ? 'no-store' : 'public, max-age=30',
    });
  } catch (error) {
    console.error('Failed to query posts:', error?.message || error);
    return jsonResponse({ ok: false, error: 'Failed to load blog posts.' }, 500, headers);
  }
}

function guessContentTypeByKey(key) {
  const lower = key.toLowerCase();
  if (lower.endsWith('.md')) return 'text/markdown; charset=utf-8';
  if (lower.endsWith('.svg')) return 'image/svg+xml; charset=utf-8';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.json')) return 'application/json; charset=utf-8';
  return 'application/octet-stream';
}

async function handleBlogAssetRequest(request, env, rawPath) {
  const headers = corsHeaders(request, env, 'GET, HEAD, OPTIONS');

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers });
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers });
  }

  let key;
  try {
    key = decodeURIComponent(rawPath.replace(/^\/+/, ''));
  } catch {
    return new Response('Invalid asset path', { status: 400, headers });
  }

  if (!key || key.includes('..') || key.startsWith('/')) {
    return new Response('Invalid asset path', { status: 400, headers });
  }

  const url = new URL(request.url);

  // Protect tmp/* assets (e.g. uploaded screenshots for Gemini Vision) with HMAC signature
  if (key.startsWith('tmp/')) {
    const exp = url.searchParams.get('exp');
    const token = url.searchParams.get('t');
    const valid = await verifyTempAssetQuery(env.TELEGRAM_WEBHOOK_SECRET, key, exp, token);
    if (!valid) {
      return new Response('Forbidden', { status: 403, headers });
    }
  }

  // Protect unpublished draft markdown files unless preview token matches
  let isDraftAsset = false;
  if (key.startsWith('posts/') && env?.DB) {
    const postRow = await env.DB.prepare(
      'SELECT status, preview_token FROM posts WHERE markdown_key = ? LIMIT 1',
    )
      .bind(key)
      .first();

    if (postRow && postRow.status !== 'published') {
      const previewToken = (url.searchParams.get('preview') || '').trim();
      if (!previewToken || previewToken !== postRow.preview_token) {
        return new Response('Not found', { status: 404, headers });
      }
      isDraftAsset = true;
    }
  }

  if (!env?.BLOG_BUCKET) {
    return new Response('Storage unavailable', { status: 503, headers });
  }

  const object = await env.BLOG_BUCKET.get(key);
  if (!object) {
    return new Response('Not found', { status: 404, headers });
  }

  const contentType = object.httpMetadata?.contentType || guessContentTypeByKey(key);
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Content-Type', contentType);
  responseHeaders.set('X-Content-Type-Options', 'nosniff');

  if (key.startsWith('tmp/') || isDraftAsset) {
    responseHeaders.set('Cache-Control', 'no-store');
  } else if (key.startsWith('img/')) {
    responseHeaders.set('Cache-Control', 'public, max-age=31536000, immutable');
  } else {
    responseHeaders.set('Cache-Control', 'public, max-age=60');
  }

  if (contentType.includes('image/svg+xml')) {
    responseHeaders.set(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:",
    );
  }

  return new Response(request.method === 'HEAD' ? null : object.body, {
    status: 200,
    headers: responseHeaders,
  });
}

/* -------------------------------------------------------------------------- */
/* Telegram Bot Webhook & Moderation Actions                                  */
/* -------------------------------------------------------------------------- */

function constantTimeEquals(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  if (!strA || strA.length !== strB.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < strA.length; i += 1) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

function extractFirstUrl(text) {
  const match = String(text || '').match(/https?:\/\/[^\s<>()]+/i);
  if (!match) return '';
  let url = match[0];
  while (url.length > 0 && '.,;!?'.includes(url[url.length - 1])) {
    url = url.slice(0, -1);
  }
  return url;
}

function classifyUrl(url) {
  const lower = String(url || '').toLowerCase();
  if (/^https?:\/\/(?:[^/]+\.)?(?:facebook\.com|fb\.com|fb\.watch|m\.facebook\.com)\b/i.test(lower)) {
    return 'facebook';
  }
  if (/^https?:\/\/(?:[^/]+\.)?(?:linkedin\.com|lnkd\.in)\b/i.test(lower)) {
    return 'linkedin';
  }
  return 'url';
}

async function publishPostBySlug(env, slug) {
  const post = await env.DB.prepare('SELECT * FROM posts WHERE slug = ? LIMIT 1')
    .bind(slug)
    .first();
  if (!post) {
    return null;
  }
  await env.DB.prepare(
    "UPDATE posts SET status = 'published', published_at = COALESCE(published_at, datetime('now')) WHERE slug = ?",
  )
    .bind(slug)
    .run();
  return post;
}

async function deletePostBySlug(env, slug) {
  const post = await env.DB.prepare('SELECT * FROM posts WHERE slug = ? LIMIT 1')
    .bind(slug)
    .first();
  if (!post) {
    return null;
  }
  const keysToDelete = [
    post.markdown_key,
    post.cover_key,
    post.diagram_key,
    post.chart_key,
  ].filter(Boolean);

  if (keysToDelete.length > 0 && env.BLOG_BUCKET) {
    try {
      await env.BLOG_BUCKET.delete(keysToDelete);
    } catch (err) {
      console.error('R2 delete cleanup failed:', err?.message || err);
    }
  }
  await env.DB.prepare('DELETE FROM posts WHERE slug = ?').bind(slug).run();
  return post;
}

async function regenerateCoverForSlug(env, slug, chatId) {
  const post = await env.DB.prepare('SELECT * FROM posts WHERE slug = ? LIMIT 1')
    .bind(slug)
    .first();
  if (!post) {
    await sendMessage(
      env.TELEGRAM_BOT_TOKEN,
      chatId,
      `❌ Post <code>${escapeTelegramHtml(slug)}</code> not found.`,
    );
    return;
  }

  const imageModel = env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image';
  const prompt = `Editorial high-tech digital cover illustration for an engineering deep dive titled "${post.title}". ${post.subtitle}. Deep navy blue (#081226), luminous cobalt (#2563eb), and cyan (#38bdf8) geometric architecture aesthetic, 16:9 composition, crisp studio lighting, zero text, no words, no letters, no watermarks.`;

  const imageRes = await callGeminiImage({
    apiKey: env.GEMINI_API_KEY,
    model: imageModel,
    prompt,
    aspectRatio: '16:9',
    imageSize: '1K',
    mimeType: 'image/jpeg',
  });

  const ext = imageRes.contentType?.includes('png')
    ? 'png'
    : imageRes.contentType?.includes('webp')
      ? 'webp'
      : 'jpg';
  const newCoverKey = `img/covers/${slug}-${Date.now().toString(36)}.${ext}`;

  await env.BLOG_BUCKET.put(
    newCoverKey,
    imageRes.stream ? imageRes.stream : imageRes.bytes,
    {
      httpMetadata: {
        contentType: imageRes.contentType || 'image/jpeg',
        cacheControl: 'public, max-age=31536000, immutable',
      },
    },
  );

  await env.DB.prepare('UPDATE posts SET cover_key = ? WHERE slug = ?')
    .bind(newCoverKey, slug)
    .run();

  if (post.cover_key && post.cover_key !== newCoverKey) {
    try {
      await env.BLOG_BUCKET.delete(post.cover_key);
    } catch {
      // Ignore cleanup error
    }
  }

  const siteOrigin = (env.SITE_ORIGIN || 'https://tranngoctan.io.vn').replace(/\/$/, '');
  const linkUrl =
    post.status === 'published'
      ? `${siteOrigin}/#blog/${post.slug}`
      : `${siteOrigin}/#blog/${post.slug}?preview=${post.preview_token}`;

  await sendMessage(
    env.TELEGRAM_BOT_TOKEN,
    chatId,
    `🎨 <b>New cover generated</b> for <b>${escapeTelegramHtml(post.title)}</b>!\n🔗 <a href="${linkUrl}">Open Preview</a>`,
    {
      reply_markup:
        post.status === 'published'
          ? undefined
          : {
              inline_keyboard: [
                [{ text: '✅ Publish to Blog', callback_data: `pub:${post.slug}` }],
                [
                  { text: '🎨 Regenerate Cover', callback_data: `recov:${post.slug}` },
                  { text: '🗑️ Delete Draft', callback_data: `del:${post.slug}` },
                ],
              ],
            },
    },
  );
}

async function handleCallbackQuery(callbackQuery, env, ctx) {
  const data = String(callbackQuery.data || '');
  const chatId = callbackQuery.message?.chat?.id;
  const messageId = callbackQuery.message?.message_id;
  const siteOrigin = (env.SITE_ORIGIN || 'https://tranngoctan.io.vn').replace(/\/$/, '');

  if (data.startsWith('go:')) {
    const jobId = data.slice('go:'.length);
    const updateRes = await env.DB.prepare(
      "UPDATE jobs SET status = 'queued', updated_at = datetime('now') WHERE id = ? AND status = 'pending_confirmation'",
    )
      .bind(jobId)
      .run();

    if (!updateRes?.meta?.changes) {
      await answerCallbackQuery(
        env.TELEGRAM_BOT_TOKEN,
        callbackQuery.id,
        'Already started or cancelled.',
      );
      return;
    }

    const job = await env.DB.prepare('SELECT * FROM jobs WHERE id = ? LIMIT 1')
      .bind(jobId)
      .first();
    if (!job) {
      await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callbackQuery.id, 'Job not found.');
      return;
    }

    const mediaCountRow = await env.DB.prepare(
      'SELECT COUNT(*) AS cnt FROM job_media WHERE job_id = ?',
    )
      .bind(jobId)
      .first();
    const mediaCount = Number(mediaCountRow?.cnt) || 0;

    const instance = await env.BLOG_WORKFLOW.create({
      id: job.id,
      params: {
        jobId: job.id,
        chatId: job.telegram_chat_id,
        inputType: job.input_type,
        inputUrl: job.input_url || '',
        inputText: job.input_text || '',
        mediaGroupId: null,
      },
    });

    await env.DB.prepare('UPDATE jobs SET workflow_instance_id = ? WHERE id = ?')
      .bind(instance.id, job.id)
      .run();

    await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callbackQuery.id, '🚀 Generation started!');

    const sourceSummary =
      mediaCount > 0
        ? `${mediaCount} screenshot${mediaCount > 1 ? 's' : ''}`
        : job.input_url
          ? `<code>${escapeTelegramHtml(job.input_url)}</code>`
          : 'your topic notes';

    if (chatId && messageId) {
      await editMessageText(
        env.TELEGRAM_BOT_TOKEN,
        chatId,
        messageId,
        `🚀 <b>Started job</b> <code>${escapeTelegramHtml(job.id.slice(0, 8))}</code>\n📥 Source: ${sourceSummary}\n⏳ Researching &amp; drafting a 3,000–5,000 word post with 3 visuals (takes ~2–3 minutes)...`,
      );
    }
    return;
  }

  if (data.startsWith('cancel:')) {
    const jobId = data.slice('cancel:'.length);
    const updateRes = await env.DB.prepare(
      "UPDATE jobs SET status = 'cancelled', updated_at = datetime('now') WHERE id = ? AND status = 'pending_confirmation'",
    )
      .bind(jobId)
      .run();

    if (!updateRes?.meta?.changes) {
      await answerCallbackQuery(
        env.TELEGRAM_BOT_TOKEN,
        callbackQuery.id,
        'Already started or cancelled.',
      );
      return;
    }

    if (env.BLOG_BUCKET) {
      try {
        const listed = await env.BLOG_BUCKET.list({ prefix: `tmp/${jobId}/` });
        if (listed?.objects?.length > 0) {
          await env.BLOG_BUCKET.delete(listed.objects.map((o) => o.key));
        }
      } catch {
        // Ignore cleanup errors
      }
    }
    await env.DB.prepare('DELETE FROM job_media WHERE job_id = ?').bind(jobId).run();

    await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callbackQuery.id, 'Cancelled.');
    if (chatId && messageId) {
      await editMessageText(
        env.TELEGRAM_BOT_TOKEN,
        chatId,
        messageId,
        `❌ <b>Cancelled</b> job <code>${escapeTelegramHtml(jobId.slice(0, 8))}</code>.`,
      );
    }
    return;
  }

  if (data.startsWith('pub:')) {
    const slug = data.slice('pub:'.length);
    const post = await publishPostBySlug(env, slug);
    if (!post) {
      await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callbackQuery.id, 'Draft not found.');
      return;
    }
    await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callbackQuery.id, 'Published live!');
    const liveUrl = `${siteOrigin}/#blog/${post.slug}`;
    if (chatId && messageId) {
      await editMessageText(
        env.TELEGRAM_BOT_TOKEN,
        chatId,
        messageId,
        `🚀 <b>Published Live (#${escapeTelegramHtml(post.number)})</b>\n\n<b>${escapeTelegramHtml(post.title)}</b>\n📝 ${Number(post.word_count).toLocaleString()} words • ⏱ ${escapeTelegramHtml(post.read_time)}\n\n🌐 <a href="${liveUrl}">${liveUrl}</a>`,
      );
    }
    return;
  }

  if (data.startsWith('del:')) {
    const slug = data.slice('del:'.length);
    const deleted = await deletePostBySlug(env, slug);
    if (!deleted) {
      await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callbackQuery.id, 'Already deleted.');
      return;
    }
    await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callbackQuery.id, 'Draft deleted.');
    if (chatId && messageId) {
      await editMessageText(
        env.TELEGRAM_BOT_TOKEN,
        chatId,
        messageId,
        `🗑️ <b>Deleted:</b> ${escapeTelegramHtml(deleted.title)}`,
      );
    }
    return;
  }

  if (data.startsWith('recov:')) {
    const slug = data.slice('recov:'.length);
    await answerCallbackQuery(
      env.TELEGRAM_BOT_TOKEN,
      callbackQuery.id,
      '🎨 Regenerating 1K cover image...',
    );
    if (chatId) {
      ctx.waitUntil(
        regenerateCoverForSlug(env, slug, chatId).catch(async (err) => {
          await sendMessage(
            env.TELEGRAM_BOT_TOKEN,
            chatId,
            `❌ Cover regeneration failed: <code>${escapeTelegramHtml(err?.message || 'Error')}</code>`,
          );
        }),
      );
    }
    return;
  }

  await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callbackQuery.id, 'Unknown action.');
}

async function handleTelegramCommand(text, chatId, env) {
  const trimmed = text.trim();
  const [cmdRaw, ...rest] = trimmed.split(/\s+/);
  const cmd = cmdRaw.toLowerCase().split('@')[0];
  const arg = rest.join(' ').trim();
  const siteOrigin = (env.SITE_ORIGIN || 'https://tranngoctan.io.vn').replace(/\/$/, '');

  if (cmd === '/start' || cmd === '/help') {
    await sendMessage(
      env.TELEGRAM_BOT_TOKEN,
      chatId,
      [
        '👋 <b>Harry Tran AI Blog Agent</b> is ready!',
        '',
        '<b>Send me any of these:</b>',
        '• A web article / GitHub / docs URL (+ optional notes)',
        '• A Facebook or LinkedIn post link <i>(if blocked, I will ask you for a screenshot)</i>',
        '• 1 or more screenshots directly (+ optional caption)',
        '• A topic brief in plain text',
        '',
        '<b>Commands:</b>',
        '/drafts — list unpublished drafts with preview links',
        '/status — view recent generation jobs',
        '/publish &lt;slug&gt; — publish a draft',
        '/delete &lt;slug&gt; — delete a draft/post',
      ].join('\n'),
    );
    return;
  }

  if (cmd === '/status') {
    const res = await env.DB.prepare(
      'SELECT id, input_type, status, post_slug, error_message, created_at FROM jobs WHERE telegram_chat_id = ? ORDER BY created_at DESC LIMIT 5',
    )
      .bind(String(chatId))
      .all();
    const rows = res?.results || [];
    if (rows.length === 0) {
      await sendMessage(env.TELEGRAM_BOT_TOKEN, chatId, 'No jobs found yet. Send a link or screenshot to start!');
      return;
    }
    const lines = rows.map(
      (r) =>
        `• <b>${escapeTelegramHtml(r.status)}</b> (${escapeTelegramHtml(r.input_type)}) — ${r.post_slug ? `<code>${escapeTelegramHtml(r.post_slug)}</code>` : `<code>${escapeTelegramHtml(r.id.slice(0, 8))}</code>`}${r.error_message ? `\n  ⚠️ ${escapeTelegramHtml(r.error_message.slice(0, 120))}` : ''}`,
    );
    await sendMessage(env.TELEGRAM_BOT_TOKEN, chatId, `<b>Recent Jobs</b>\n\n${lines.join('\n')}`);
    return;
  }

  if (cmd === '/drafts') {
    const res = await env.DB.prepare(
      "SELECT number, slug, title, word_count, preview_token FROM posts WHERE status = 'draft' ORDER BY id DESC LIMIT 10",
    ).all();
    const rows = res?.results || [];
    if (rows.length === 0) {
      await sendMessage(env.TELEGRAM_BOT_TOKEN, chatId, 'No unpublished drafts right now.');
      return;
    }
    for (const r of rows) {
      const previewUrl = `${siteOrigin}/#blog/${r.slug}?preview=${r.preview_token}`;
      await sendMessage(
        env.TELEGRAM_BOT_TOKEN,
        chatId,
        `📄 <b>#${escapeTelegramHtml(r.number)} — ${escapeTelegramHtml(r.title)}</b>\n📝 ${Number(r.word_count).toLocaleString()} words\n🔗 <a href="${previewUrl}">Preview Draft</a>`,
        {
          reply_markup: {
            inline_keyboard: [
              [
                { text: '✅ Publish', callback_data: `pub:${r.slug}` },
                { text: '🗑️ Delete', callback_data: `del:${r.slug}` },
              ],
            ],
          },
        },
      );
    }
    return;
  }

  if (cmd === '/publish' && arg) {
    const post = await publishPostBySlug(env, arg);
    if (!post) {
      await sendMessage(env.TELEGRAM_BOT_TOKEN, chatId, `❌ Draft <code>${escapeTelegramHtml(arg)}</code> not found.`);
      return;
    }
    await sendMessage(
      env.TELEGRAM_BOT_TOKEN,
      chatId,
      `🚀 Published: <a href="${siteOrigin}/#blog/${post.slug}">${escapeTelegramHtml(post.title)}</a>`,
    );
    return;
  }

  if (cmd === '/delete' && arg) {
    const deleted = await deletePostBySlug(env, arg);
    if (!deleted) {
      await sendMessage(env.TELEGRAM_BOT_TOKEN, chatId, `❌ Post <code>${escapeTelegramHtml(arg)}</code> not found.`);
      return;
    }
    await sendMessage(
      env.TELEGRAM_BOT_TOKEN,
      chatId,
      `🗑️ Deleted <b>${escapeTelegramHtml(deleted.title)}</b>.`,
    );
    return;
  }

  await sendMessage(
    env.TELEGRAM_BOT_TOKEN,
    chatId,
    'Unknown command or missing argument. Send /help for usage.',
  );
}

async function handleTelegramWebhook(request, env, ctx) {
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405);
  }

  const secretHeader = request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '';
  if (!env?.TELEGRAM_WEBHOOK_SECRET || !constantTimeEquals(secretHeader, env.TELEGRAM_WEBHOOK_SECRET)) {
    return jsonResponse({ ok: false, error: 'Unauthorized.' }, 401);
  }

  const parsed = await readBoundedJson(request, MAX_TELEGRAM_BODY_BYTES);
  if (parsed.error) {
    return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  }

  const update = parsed.data;
  const senderId = update.message?.from?.id ?? update.callback_query?.from?.id ?? null;

  if (!env?.TELEGRAM_ALLOWED_USER_ID || String(senderId) !== String(env.TELEGRAM_ALLOWED_USER_ID)) {
    // Ignore unauthorized senders without triggering work
    return jsonResponse({ ok: true, ignored: true }, 200);
  }

  if (update.callback_query) {
    await handleCallbackQuery(update.callback_query, env, ctx);
    return jsonResponse({ ok: true }, 200);
  }

  const msg = update.message;
  if (!msg || !msg.chat?.id) {
    return jsonResponse({ ok: true }, 200);
  }

  const chatId = msg.chat.id;
  const textContent = (msg.text || msg.caption || '').trim();
  const photos = Array.isArray(msg.photo) ? msg.photo : [];
  const largestPhoto = photos.length > 0 ? photos[photos.length - 1] : null;
  const docImage =
    !largestPhoto && msg.document?.mime_type?.startsWith('image/') ? msg.document : null;
  const incomingFile = largestPhoto || docImage;
  const mediaGroupId = msg.media_group_id ? String(msg.media_group_id) : null;

  if (msg.text && msg.text.trim().startsWith('/')) {
    await handleTelegramCommand(msg.text, chatId, env);
    return jsonResponse({ ok: true }, 200);
  }

  // 1. Check if this photo belongs to an already-queued media_group_id album
  if (mediaGroupId) {
    const existingGroupJob = await env.DB.prepare(
      'SELECT id, status, workflow_instance_id FROM jobs WHERE media_group_id = ? ORDER BY created_at DESC LIMIT 1',
    )
      .bind(mediaGroupId)
      .first();

    if (existingGroupJob && incomingFile) {
      const r2Key = `tmp/${existingGroupJob.id}/media-${Date.now()}-${incomingFile.file_unique_id}.jpg`;
      const saved = await streamTelegramFileToR2(
        env.TELEGRAM_BOT_TOKEN,
        incomingFile.file_id,
        env.BLOG_BUCKET,
        r2Key,
      );
      await env.DB.prepare(
        'INSERT INTO job_media (job_id, media_group_id, telegram_file_id, r2_key, mime_type, caption) VALUES (?, ?, ?, ?, ?, ?)',
      )
        .bind(
          existingGroupJob.id,
          mediaGroupId,
          incomingFile.file_id,
          saved.r2Key,
          saved.mimeType,
          msg.caption || null,
        )
        .run();
      return jsonResponse({ ok: true, grouped: true }, 200);
    }
  }

  // 2. Check if there is an active job waiting for Facebook/LinkedIn screenshots or pasted text
  const awaitingJob = await env.DB.prepare(
    "SELECT id, workflow_instance_id FROM jobs WHERE telegram_chat_id = ? AND status = 'awaiting_screenshot' ORDER BY updated_at DESC LIMIT 1",
  )
    .bind(String(chatId))
    .first();

  if (awaitingJob) {
    if (incomingFile) {
      const r2Key = `tmp/${awaitingJob.id}/fb-${Date.now()}-${incomingFile.file_unique_id}.jpg`;
      const saved = await streamTelegramFileToR2(
        env.TELEGRAM_BOT_TOKEN,
        incomingFile.file_id,
        env.BLOG_BUCKET,
        r2Key,
      );
      await env.DB.prepare(
        'INSERT INTO job_media (job_id, media_group_id, telegram_file_id, r2_key, mime_type, caption) VALUES (?, ?, ?, ?, ?, ?)',
      )
        .bind(
          awaitingJob.id,
          mediaGroupId,
          incomingFile.file_id,
          saved.r2Key,
          saved.mimeType,
          msg.caption || null,
        )
        .run();

      if (mediaGroupId) {
        await env.DB.prepare('UPDATE jobs SET media_group_id = ? WHERE id = ?')
          .bind(mediaGroupId, awaitingJob.id)
          .run();
      }

      const instance = await env.BLOG_WORKFLOW.get(awaitingJob.workflow_instance_id);
      await instance.sendEvent({
        type: 'user-screenshot',
        payload: {
          mediaGroupId,
          caption: msg.caption || '',
        },
      });

      await sendMessage(
        env.TELEGRAM_BOT_TOKEN,
        chatId,
        '📸 Got your screenshot! Resuming deep research &amp; 3,000–5,000 word drafting...',
      );
      return jsonResponse({ ok: true, resumed: true }, 200);
    }

    if (textContent && !extractFirstUrl(textContent)) {
      const instance = await env.BLOG_WORKFLOW.get(awaitingJob.workflow_instance_id);
      await instance.sendEvent({
        type: 'user-screenshot',
        payload: { pastedText: textContent },
      });
      await sendMessage(
        env.TELEGRAM_BOT_TOKEN,
        chatId,
        '📝 Got your pasted text! Resuming deep research &amp; 3,000–5,000 word drafting...',
      );
      return jsonResponse({ ok: true, resumed: true }, 200);
    }
  }

  // 3. Create a new blog generation job & start Cloudflare Workflow
  if (!incomingFile && !textContent) {
    await sendMessage(
      env.TELEGRAM_BOT_TOKEN,
      chatId,
      'Please send a web/social URL, screenshot(s), or topic notes.',
    );
    return jsonResponse({ ok: true }, 200);
  }

  const jobId = crypto.randomUUID();
  const detectedUrl = extractFirstUrl(textContent);
  const inputType = incomingFile
    ? 'screenshot'
    : detectedUrl
      ? classifyUrl(detectedUrl)
      : 'text';

  await env.DB.prepare(
    `INSERT INTO jobs (id, telegram_chat_id, telegram_message_id, media_group_id, input_type, input_url, input_text, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_confirmation')`,
  )
    .bind(
      jobId,
      String(chatId),
      msg.message_id || null,
      mediaGroupId,
      inputType,
      detectedUrl || null,
      textContent || null,
    )
    .run();

  if (incomingFile) {
    const r2Key = `tmp/${jobId}/media-${Date.now()}-${incomingFile.file_unique_id}.jpg`;
    const saved = await streamTelegramFileToR2(
      env.TELEGRAM_BOT_TOKEN,
      incomingFile.file_id,
      env.BLOG_BUCKET,
      r2Key,
    );
    await env.DB.prepare(
      'INSERT INTO job_media (job_id, media_group_id, telegram_file_id, r2_key, mime_type, caption) VALUES (?, ?, ?, ?, ?, ?)',
    )
      .bind(
        jobId,
        mediaGroupId,
        incomingFile.file_id,
        saved.r2Key,
        saved.mimeType,
        msg.caption || null,
      )
      .run();
  }

  const typeLabelMap = {
    url: 'Web URL',
    facebook: 'Facebook Post',
    linkedin: 'LinkedIn Post',
    screenshot: 'Screenshot(s)',
    text: 'Topic Notes',
  };
  const typeLabel = typeLabelMap[inputType] || inputType;
  const previewSnippet = detectedUrl
    ? detectedUrl
    : textContent
      ? textContent.length > 220
        ? `${textContent.slice(0, 220)}…`
        : textContent
      : 'Attached screenshot(s)';

  await sendMessage(
    env.TELEGRAM_BOT_TOKEN,
    chatId,
    [
      `📝 <b>Confirm Blog Generation</b> (<code>${escapeTelegramHtml(jobId.slice(0, 8))}</code>)`,
      `📥 <b>Source (${escapeTelegramHtml(typeLabel)}):</b> ${detectedUrl ? `<code>${escapeTelegramHtml(previewSnippet)}</code>` : escapeTelegramHtml(previewSnippet)}`,
      `📏 <b>Target:</b> 3,000–5,000 words • 3 visuals (cover + 2 tailored illustrations/diagrams/charts)`,
      '',
      'Tap <b>Start Generation</b> when ready (if sending multiple screenshots, wait 1–2s for all uploads first).',
    ].join('\n'),
    {
      reply_markup: {
        inline_keyboard: [
          [
            { text: '✅ Start Generation', callback_data: `go:${jobId}` },
            { text: '❌ Cancel', callback_data: `cancel:${jobId}` },
          ],
        ],
      },
    },
  );

  return jsonResponse({ ok: true, jobId, status: 'pending_confirmation' }, 200);
}

/* -------------------------------------------------------------------------- */
/* Main Worker Router                                                         */
/* -------------------------------------------------------------------------- */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/contact') {
      return handleContactRequest(request, env);
    }

    if (url.pathname === '/api/blog/posts') {
      return handleBlogPostsRequest(request, env);
    }

    if (url.pathname.startsWith('/api/blog/assets/')) {
      const assetPath = url.pathname.slice('/api/blog/assets/'.length);
      return handleBlogAssetRequest(request, env, assetPath);
    }

    if (url.pathname === '/api/telegram/webhook') {
      return handleTelegramWebhook(request, env, ctx);
    }

    if (url.pathname.startsWith('/api/')) {
      return jsonResponse({ ok: false, error: 'Not found.' }, 404);
    }

    if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
