import React from 'react';

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Extract the YouTube video ID and whether the URL is a Short.
 * Supports watch?v=, shorts/, youtu.be/, embed/, and bare 11-character IDs.
 */
export function parseYouTubeInput(input) {
  if (typeof input !== 'string') {
    return { videoId: null, isShort: false };
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return { videoId: null, isShort: false };
  }

  if (YOUTUBE_ID_RE.test(trimmed)) {
    return { videoId: trimmed, isShort: false };
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    const segments = parsed.pathname.split('/').filter(Boolean);

    if (host === 'youtu.be' && segments[0]) {
      return { videoId: segments[0], isShort: false };
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (parsed.pathname === '/watch') {
        const videoId = parsed.searchParams.get('v');
        return { videoId: videoId || null, isShort: false };
      }

      if (segments[0] === 'shorts' && segments[1]) {
        return { videoId: segments[1], isShort: true };
      }

      if (
        (segments[0] === 'embed' || segments[0] === 'live') &&
        segments[1]
      ) {
        return { videoId: segments[1], isShort: false };
      }
    }
  } catch {
    return { videoId: null, isShort: false };
  }

  return { videoId: null, isShort: false };
}

export default function YouTubeEmbed({
  url,
  id,
  title = 'YouTube video player',
  shorts,
  maxWidth,
  aspectRatio,
  className,
}) {
  const { videoId, isShort } = parseYouTubeInput(id || url);

  if (!videoId) {
    return (
      <div
        className={className}
        style={{
          padding: '1rem',
          margin: '1.5rem 0',
          borderRadius: '12px',
          border: '1px solid currentColor',
          opacity: 0.75,
        }}
      >
        Invalid YouTube URL or video ID.
      </div>
    );
  }

  const isVertical = typeof shorts === 'boolean' ? shorts : isShort;
  const resolvedMaxWidth = maxWidth ?? (isVertical ? '360px' : '100%');
  const resolvedAspectRatio = aspectRatio ?? (isVertical ? '9 / 16' : '16 / 9');

  return (
    <div
      className={className}
      style={{ maxWidth: resolvedMaxWidth, margin: '1.5rem auto' }}
    >
      <iframe
        style={{
          width: '100%',
          aspectRatio: resolvedAspectRatio,
          border: 0,
          borderRadius: '12px',
          display: 'block',
        }}
        src={`https://www.youtube.com/embed/${videoId}`}
        title={title}
        loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    </div>
  );
}
