const encoder = new TextEncoder();

async function getHmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(String(secret || '')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function signTempAssetQuery(secret, key, ttlSeconds = 3600) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const cryptoKey = await getHmacKey(secret);
  const sigBuf = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(`${key}:${exp}`));
  return `exp=${exp}&t=${toHex(sigBuf)}`;
}

export async function verifyTempAssetQuery(secret, key, expParam, tokenParam) {
  if (!secret || !key || !expParam || !tokenParam) {
    return false;
  }
  const exp = Number(expParam);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const cryptoKey = await getHmacKey(secret);
  const expectedBuf = await crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(`${key}:${exp}`));
  const expectedHex = toHex(expectedBuf);
  if (expectedHex.length !== String(tokenParam).length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i += 1) {
    diff |= expectedHex.charCodeAt(i) ^ String(tokenParam).charCodeAt(i);
  }
  return diff === 0;
}
