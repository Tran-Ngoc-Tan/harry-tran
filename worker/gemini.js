const GEMINI_INTERACTIONS_URL =
  'https://generativelanguage.googleapis.com/v1beta/interactions';
const API_REVISION = '2026-05-20';

function collectTextParts(items, texts) {
  if (!Array.isArray(items)) {
    return;
  }
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    if (item.type === 'text' && typeof item.text === 'string') {
      texts.push(item.text);
    } else if (typeof item.text === 'string' && !item.type) {
      texts.push(item.text);
    }
  }
}

function collectGroundingSources(items, sources, seenUrls) {
  if (!Array.isArray(items)) {
    return;
  }
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    if (
      (item.type === 'google_search_result' || item.type === 'url_context_result') &&
      typeof item.url === 'string' &&
      item.url.startsWith('http')
    ) {
      if (!seenUrls.has(item.url)) {
        seenUrls.add(item.url);
        sources.push({
          title: typeof item.title === 'string' ? item.title : item.url,
          url: item.url,
        });
      }
    }
    if (Array.isArray(item.results)) {
      collectGroundingSources(item.results, sources, seenUrls);
    }
    if (Array.isArray(item.annotations)) {
      for (const ann of item.annotations) {
        if (ann && typeof ann.url === 'string' && ann.url.startsWith('http') && !seenUrls.has(ann.url)) {
          seenUrls.add(ann.url);
          sources.push({
            title: typeof ann.title === 'string' ? ann.title : ann.url,
            url: ann.url,
          });
        }
      }
    }
  }
}

/**
 * Extracts text and grounded citation URLs from a Gemini Interactions REST response.
 */
export function extractTextFromInteraction(data) {
  const texts = [];
  const sources = [];
  const seenUrls = new Set();

  if (Array.isArray(data?.steps)) {
    for (const step of data.steps) {
      if (!step || typeof step !== 'object') {
        continue;
      }
      if (step.type === 'model_output') {
        collectTextParts(step.content, texts);
      }
      collectGroundingSources(step.content, sources, seenUrls);
    }
  }

  if (texts.length === 0 && Array.isArray(data?.outputs)) {
    collectTextParts(data.outputs, texts);
    collectGroundingSources(data.outputs, sources, seenUrls);
  }

  if (texts.length === 0 && typeof data?.output_text === 'string') {
    texts.push(data.output_text);
  }

  return {
    text: texts.join('\n').trim(),
    sources,
  };
}

function extractImageFromInteraction(data) {
  const candidates = [];

  if (Array.isArray(data?.steps)) {
    for (const step of data.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        candidates.push(...step.content);
      }
    }
  }
  if (Array.isArray(data?.outputs)) {
    candidates.push(...data.outputs);
  }

  for (const item of candidates) {
    if (item?.type === 'image') {
      return item;
    }
  }
  return null;
}

function decodeBase64ToBytes(base64) {
  const clean = String(base64 || '').replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function postInteraction(apiKey, body, timeoutMs = 110000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(GEMINI_INTERACTIONS_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'Api-Revision': API_REVISION,
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    if (error?.name === 'AbortError' || controller.signal.aborted) {
      const timeoutErr = new Error(`Gemini API request timed out after ${timeoutMs}ms`);
      timeoutErr.isTimeout = true;
      timeoutErr.status = 524;
      throw timeoutErr;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    const err = new Error(`Gemini API HTTP ${response.status}: ${errorText.slice(0, 600)}`);
    err.status = response.status;
    err.body = errorText;
    throw err;
  }

  return response.json();
}

function normalizeThinkingLevel(model, requestedLevel) {
  if (!requestedLevel) {
    return undefined;
  }
  // Gemini 4 models and gemini-3.8-flash support low | medium | high (not minimal)
  if (requestedLevel === 'minimal' && (/gemini-4/i.test(model) || /gemini-3\.8/i.test(model))) {
    return 'low';
  }
  return requestedLevel;
}

/**
 * Calls the Gemini Interactions API for text, grounded research, or structured JSON output.
 */
export async function callGeminiText({
  apiKey,
  model = 'gemini-3.8-flash',
  input,
  systemInstruction,
  tools,
  serviceTier,
  thinkingLevel,
  responseSchema,
  maxOutputTokens,
}) {
  const body = {
    model,
    input,
  };

  if (systemInstruction) {
    body.system_instruction = systemInstruction;
  }
  if (Array.isArray(tools) && tools.length > 0) {
    body.tools = tools;
  }

  const hasBuiltInTools = Array.isArray(tools) && tools.length > 0;
  if (serviceTier && !hasBuiltInTools) {
    body.service_tier = serviceTier;
  }

  const generationConfig = {};
  const normalizedThinking = normalizeThinkingLevel(model, thinkingLevel);
  if (normalizedThinking) {
    generationConfig.thinking_level = normalizedThinking;
  }
  if (typeof maxOutputTokens === 'number') {
    generationConfig.max_output_tokens = maxOutputTokens;
  }
  if (Object.keys(generationConfig).length > 0) {
    body.generation_config = generationConfig;
  }

  if (responseSchema) {
    body.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: responseSchema,
    };
  }

  let data;
  try {
    data = await postInteraction(
      apiKey,
      body,
      body.service_tier === 'flex' ? 55000 : 110000,
    );
  } catch (error) {
    // Automatically retry once on standard tier if Flex times out, is congested, or is unsupported
    if (
      body.service_tier === 'flex' &&
      (error.isTimeout || [400, 429, 500, 502, 503, 504, 524].includes(error.status))
    ) {
      const fallbackBody = { ...body };
      delete fallbackBody.service_tier;
      data = await postInteraction(apiKey, fallbackBody, 110000);
    } else {
      throw error;
    }
  }

  const { text, sources } = extractTextFromInteraction(data);
  if (!text) {
    throw new Error(`Gemini returned empty text output (status=${data?.status || 'unknown'}).`);
  }

  return {
    text,
    sources,
    rawUsage: data?.usage || null,
  };
}

/**
 * Calls Gemini multimodal vision on one or more image URLs/URIs or base64 payloads.
 */
export async function callGeminiVision({
  apiKey,
  model = 'gemini-3.8-flash',
  prompt,
  imageInputs,
  thinkingLevel = 'low',
  maxOutputTokens = 4096,
}) {
  const input = [{ type: 'text', text: prompt }];

  for (const img of imageInputs) {
    if (img.uri) {
      input.push({
        type: 'image',
        uri: img.uri,
        mime_type: img.mimeType || 'image/jpeg',
      });
    } else if (img.data) {
      input.push({
        type: 'image',
        data: img.data,
        mime_type: img.mimeType || 'image/jpeg',
      });
    }
  }

  return callGeminiText({
    apiKey,
    model,
    input,
    thinkingLevel,
    maxOutputTokens,
  });
}

/**
 * Generates an image via Gemini Interactions API, preferring URI streaming with compact inline fallback.
 */
export async function callGeminiImage({
  apiKey,
  model = 'gemini-3.1-flash-image',
  prompt,
  aspectRatio = '16:9',
  imageSize = '1K',
  mimeType = 'image/jpeg',
}) {
  const primaryBody = {
    model,
    input: prompt,
    response_format: {
      type: 'image',
      aspect_ratio: aspectRatio,
      image_size: imageSize,
      mime_type: mimeType,
      delivery: 'uri',
    },
  };

  let data;
  try {
    data = await postInteraction(apiKey, primaryBody);
  } catch (error) {
    if (error.status === 400) {
      const fallbackBody = {
        model,
        input: prompt,
        response_format: {
          type: 'image',
          aspect_ratio: aspectRatio,
          image_size: imageSize,
        },
      };
      data = await postInteraction(apiKey, fallbackBody);
    } else {
      throw error;
    }
  }

  const imageItem = extractImageFromInteraction(data);
  if (!imageItem) {
    throw new Error('Gemini image generation did not return an image part.');
  }

  if (typeof imageItem.uri === 'string' && imageItem.uri.length > 0) {
    const headers = {};
    if (imageItem.uri.includes('generativelanguage.googleapis.com')) {
      headers['x-goog-api-key'] = apiKey;
    }
    const assetRes = await fetch(imageItem.uri, { headers });
    if (!assetRes.ok || !assetRes.body) {
      throw new Error(`Failed to fetch generated image URI: HTTP ${assetRes.status}`);
    }
    const contentType =
      imageItem.mime_type || assetRes.headers.get('content-type') || mimeType || 'image/jpeg';
    return { stream: assetRes.body, contentType };
  }

  if (typeof imageItem.data === 'string' && imageItem.data.length > 0) {
    const contentType = imageItem.mime_type || mimeType || 'image/jpeg';
    const bytes = decodeBase64ToBytes(imageItem.data);
    return { bytes, contentType };
  }

  throw new Error('Gemini image part contained neither uri nor data.');
}
