function escapeXml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function truncateLabel(label, maxLen = 30) {
  const str = String(label || '').trim();
  if (str.length <= maxLen) {
    return str;
  }
  return `${str.slice(0, maxLen - 1)}…`;
}

function formatNumber(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) {
    return '0';
  }
  if (Math.abs(num) >= 1000) {
    return num.toLocaleString('en-US', { maximumFractionDigits: 1 });
  }
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

/**
 * Renders a deterministic, high-contrast 1100x580 horizontal bar chart SVG from structured JSON.
 */
export function renderDataChartSvg(spec) {
  const title = truncateLabel(spec?.title || 'Key Quantitative Comparison', 66);
  const subtitle = truncateLabel(
    spec?.subtitle || 'Grounded benchmark and metric comparison from primary sources',
    92,
  );
  const unit = String(spec?.unit || '').trim();
  const sourceNote = truncateLabel(
    spec?.sourceNote || 'Source: Grounded research citations',
    88,
  );

  const rawBars = Array.isArray(spec?.bars) ? spec.bars.slice(0, 7) : [];
  const bars =
    rawBars.length > 0
      ? rawBars.map((item) => ({
          label: truncateLabel(item?.label || 'Metric', 32),
          value: Math.max(0, Number(item?.value) || 0),
          displayValue: item?.displayValue ? String(item.displayValue) : null,
          highlight: Boolean(item?.highlight),
        }))
      : [
          { label: 'Baseline Approach', value: 42, displayValue: '42', highlight: false },
          { label: 'Optimized Architecture', value: 88, displayValue: '88', highlight: true },
        ];

  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const chartLeft = 290;
  const chartRight = 965;
  const chartWidth = chartRight - chartLeft;
  const startY = 148;
  const availableHeight = 350;
  const rowStep = Math.min(62, Math.floor(availableHeight / bars.length));
  const barHeight = Math.min(34, Math.max(20, rowStep - 18));

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
    const x = Math.round(chartLeft + chartWidth * fraction);
    const tickVal = formatNumber(maxVal * fraction);
    return `
    <line x1="${x}" y1="${startY - 14}" x2="${x}" y2="${startY + rowStep * bars.length - 10}" stroke="#1e293b" stroke-width="1" stroke-dasharray="4 4" />
    <text x="${x}" y="${startY + rowStep * bars.length + 14}" fill="#64748b" font-size="12" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" text-anchor="middle">${escapeXml(tickVal)}</text>`;
  });

  const barRows = bars.map((bar, idx) => {
    const y = startY + idx * rowStep;
    const width = Math.max(8, Math.round((bar.value / maxVal) * chartWidth));
    const fill = bar.highlight
      ? 'url(#barHighlight)'
      : idx % 2 === 0
        ? 'url(#barPrimary)'
        : 'url(#barSecondary)';
    const valueText = bar.displayValue || `${formatNumber(bar.value)}${unit ? ` ${unit}` : ''}`;
    const valueX = Math.min(1065, chartLeft + width + 12);

    return `
    <text x="${chartLeft - 16}" y="${y + barHeight / 2 + 5}" fill="${bar.highlight ? '#f8fafc' : '#cbd5e1'}" font-size="14" font-weight="${bar.highlight ? '700' : '500'}" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif" text-anchor="end">${escapeXml(bar.label)}</text>
    <rect x="${chartLeft}" y="${y}" width="${chartWidth}" height="${barHeight}" rx="8" fill="#0f172a" stroke="#1e293b" stroke-width="1" />
    <rect x="${chartLeft}" y="${y}" width="${width}" height="${barHeight}" rx="8" fill="${fill}" />
    <text x="${valueX}" y="${y + barHeight / 2 + 5}" fill="${bar.highlight ? '#38bdf8' : '#e2e8f0'}" font-size="13.5" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" text-anchor="start">${escapeXml(valueText)}</text>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 580" width="1100" height="580" role="img" aria-label="${escapeXml(title)}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070d1a" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
    <linearGradient id="barPrimary" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#1d4ed8" />
      <stop offset="100%" stop-color="#3b82f6" />
    </linearGradient>
    <linearGradient id="barSecondary" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#4338ca" />
      <stop offset="100%" stop-color="#6366f1" />
    </linearGradient>
    <linearGradient id="barHighlight" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0284c7" />
      <stop offset="100%" stop-color="#38bdf8" />
    </linearGradient>
  </defs>
  <rect width="1100" height="580" rx="18" fill="url(#bgGrad)" stroke="#1e293b" stroke-width="1.5" />
  <rect x="44" y="38" width="6" height="48" rx="3" fill="#38bdf8" />
  <text x="64" y="60" fill="#f8fafc" font-size="23" font-weight="800" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif">${escapeXml(title)}</text>
  <text x="64" y="86" fill="#94a3b8" font-size="14" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif">${escapeXml(subtitle)}</text>
  ${unit ? `<rect x="930" y="42" width="126" height="28" rx="14" fill="#1e293b" /><text x="993" y="60" fill="#93c5fd" font-size="12" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" text-anchor="middle">${escapeXml(truncateLabel(unit, 16))}</text>` : ''}
  ${gridLines.join('')}
  ${barRows.join('')}
  <line x1="44" y1="528" x2="1056" y2="528" stroke="#1e293b" stroke-width="1" />
  <text x="44" y="553" fill="#64748b" font-size="12" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif">${escapeXml(sourceNote)}</text>
  <text x="1056" y="553" fill="#475569" font-size="12" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" text-anchor="end">tranngoctan.io.vn</text>
</svg>`;
}

/**
 * Generates a fallback architecture SVG if LLM SVG output fails validation twice.
 */
export function renderFallbackArchitectureSvg(title, nodes = []) {
  const safeTitle = truncateLabel(title || 'System Architecture Overview', 64);
  const steps =
    Array.isArray(nodes) && nodes.length > 0
      ? nodes.slice(0, 4).map((n) => truncateLabel(n, 24))
      : ['1. Input Ingestion', '2. Grounded Research', '3. Synthesis Engine', '4. Verified Output'];

  const boxWidth = 215;
  const gap = 42;
  const startX = 56;
  const y = 225;

  const boxes = steps.map((label, idx) => {
    const x = startX + idx * (boxWidth + gap);
    const arrow =
      idx < steps.length - 1
        ? `<line x1="${x + boxWidth}" y1="${y + 55}" x2="${x + boxWidth + gap - 6}" y2="${y + 55}" stroke="#38bdf8" stroke-width="2.5" /><polygon points="${x + boxWidth + gap},${y + 55} ${x + boxWidth + gap - 10},${y + 49} ${x + boxWidth + gap - 10},${y + 61}" fill="#38bdf8" />`
        : '';
    return `
    <rect x="${x}" y="${y}" width="${boxWidth}" height="110" rx="14" fill="#111c33" stroke="#2563eb" stroke-width="1.5" />
    <text x="${x + boxWidth / 2}" y="${y + 46}" fill="#38bdf8" font-size="12" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" text-anchor="middle">STAGE 0${idx + 1}</text>
    <text x="${x + boxWidth / 2}" y="${y + 72}" fill="#f8fafc" font-size="14" font-weight="700" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif" text-anchor="middle">${escapeXml(label)}</text>
    ${arrow}`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 580" width="1100" height="580" role="img" aria-label="${escapeXml(safeTitle)}">
  <rect width="1100" height="580" rx="18" fill="#070d1a" stroke="#1e293b" stroke-width="1.5" />
  <text x="56" y="72" fill="#f8fafc" font-size="24" font-weight="800" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif">${escapeXml(safeTitle)}</text>
  <text x="56" y="100" fill="#94a3b8" font-size="14" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif">End-to-end architectural flow and processing stages</text>
  ${boxes.join('')}
  <text x="56" y="544" fill="#64748b" font-size="12" font-family="Inter, -apple-system, BlinkMacSystemFont, sans-serif">Architecture Overview • tranngoctan.io.vn</text>
</svg>`;
}

/**
 * Extracts, sanitizes, and validates an LLM-generated SVG diagram.
 */
export function sanitizeAndValidateSvg(rawText) {
  let svg = String(rawText || '')
    .replace(/^```(?:svg|xml)?\s*/i, '')
    .trim();
  if (svg.endsWith('```')) {
    svg = svg.slice(0, -3).trimEnd();
  }

  const startIdx = svg.search(/<svg[\s>]/i);
  const endIdx = svg.lastIndexOf('</svg>');
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return { valid: false, svg: '', reason: 'Missing <svg>...</svg> root tags.' };
  }

  svg = svg.slice(startIdx, endIdx + '</svg>'.length);

  // Strip dangerous elements and inline event handlers
  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');

  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/viewBox\s*=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg viewBox="0 0 1100 580"');
  }

  // Basic structural checks
  if (svg.length < 250 || !/<(?:rect|circle|path|line|polygon|text)\b/i.test(svg)) {
    return { valid: false, svg: '', reason: 'SVG contains no visible vector primitives.' };
  }

  return { valid: true, svg, reason: '' };
}
