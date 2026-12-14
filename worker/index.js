const MAX_BODY_BYTES = 16 * 1024;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

function corsHeaders(request, env) {
  const headers = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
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

async function readBoundedJson(request) {
  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (!Number.isNaN(declaredLength) && declaredLength > MAX_BODY_BYTES) {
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
        if (totalBytes > MAX_BODY_BYTES) {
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/contact') {
      return handleContactRequest(request, env);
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
