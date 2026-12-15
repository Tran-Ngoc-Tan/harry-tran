const TELEGRAM_API_BASE = 'https://api.telegram.org';

/**
 * Escapes HTML special characters for safe Telegram HTML parse_mode messages.
 */
export function escapeTelegramHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Calls a Telegram Bot API JSON method.
 */
export async function telegramApi(token, method, payload = {}) {
  const response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) {
    const desc = data?.description || `HTTP ${response.status}`;
    throw new Error(`Telegram ${method} failed: ${desc}`);
  }
  return data.result;
}

/**
 * Sends an HTML message to a Telegram chat.
 */
export function sendMessage(token, chatId, htmlText, extra = {}) {
  return telegramApi(token, 'sendMessage', {
    chat_id: chatId,
    text: htmlText,
    parse_mode: 'HTML',
    disable_web_page_preview: false,
    ...extra,
  });
}

/**
 * Edits an existing Telegram message text.
 */
export function editMessageText(token, chatId, messageId, htmlText, extra = {}) {
  return telegramApi(token, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: htmlText,
    parse_mode: 'HTML',
    ...extra,
  });
}

/**
 * Answers a Telegram inline keyboard callback query.
 */
export function answerCallbackQuery(token, callbackQueryId, text = '') {
  return telegramApi(token, 'answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    text,
    show_alert: false,
  });
}

function guessMimeTypeFromPath(filePath) {
  const lower = String(filePath || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

/**
 * Streams a Telegram file directly into Cloudflare R2 without base64 decoding.
 */
export async function streamTelegramFileToR2(token, fileId, r2Bucket, r2Key) {
  const fileInfo = await telegramApi(token, 'getFile', { file_id: fileId });
  if (!fileInfo?.file_path) {
    throw new Error('Telegram getFile did not return file_path.');
  }

  const downloadUrl = `${TELEGRAM_API_BASE}/file/bot${token}/${fileInfo.file_path}`;
  const res = await fetch(downloadUrl);
  if (!res.ok || !res.body) {
    throw new Error(`Telegram file download failed: HTTP ${res.status}`);
  }

  const headerType = res.headers.get('content-type');
  const mimeType =
    headerType && headerType.startsWith('image/')
      ? headerType
      : guessMimeTypeFromPath(fileInfo.file_path);

  await r2Bucket.put(r2Key, res.body, {
    httpMetadata: {
      contentType: mimeType,
    },
  });

  return {
    r2Key,
    mimeType,
    fileSize: fileInfo.file_size || null,
  };
}
