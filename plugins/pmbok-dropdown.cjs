const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const { PMBOK_TOPIC_METADATA: TOPIC_METADATA } = require('./pmbok-topics.cjs');

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readFrontmatter(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!match) return {};
    return yaml.load(match[1]) || {};
  } catch {
    return {};
  }
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

function resolveDocHref(routeBasePath, docSlug, fallbackName) {
  const base = routeBasePath.replace(/\/$/, '');
  if (typeof docSlug === 'string' && docSlug.trim()) {
    const clean = docSlug.trim();
    if (clean === '/') return base;
    if (clean.startsWith('/')) return `${base}${clean}`;
    return `${base}/${clean}`;
  }
  return `${base}/${fallbackName}`;
}

function getFirstLayerChildren(topicDir, routeBasePath) {
  if (!fs.existsSync(topicDir)) return [];

  const entries = fs.readdirSync(topicDir, { withFileTypes: true });
  const children = [];

  for (const entry of entries) {
    if (entry.name.startsWith('_') || entry.name.startsWith('.')) continue;

    if (entry.isFile() && /\.(md|mdx)$/i.test(entry.name)) {
      const basename = entry.name.replace(/\.(md|mdx)$/i, '');
      if (basename.toLowerCase() === 'index') continue;

      const fm = readFrontmatter(path.join(topicDir, entry.name));
      children.push({
        label: fm.sidebar_label || fm.title || basename,
        position: typeof fm.sidebar_position === 'number' ? fm.sidebar_position : 9999,
        href: resolveDocHref(routeBasePath, fm.slug, basename),
      });
    } else if (entry.isDirectory()) {
      const subDir = path.join(topicDir, entry.name);
      const subFiles = fs.readdirSync(subDir);
      const indexFile = subFiles.find((name) => /^index\.(md|mdx)$/i.test(name));
      const hasAnyDoc =
        Boolean(indexFile) || subFiles.some((name) => /\.(md|mdx)$/i.test(name));
      if (!hasAnyDoc) continue;

      const category = readJson(path.join(subDir, '_category_.json')) || {};
      const indexFm = indexFile ? readFrontmatter(path.join(subDir, indexFile)) : {};
      children.push({
        label: category.label || indexFm.title || entry.name,
        position:
          typeof category.position === 'number'
            ? category.position
            : typeof indexFm.sidebar_position === 'number'
              ? indexFm.sidebar_position
              : 9999,
        href: `${routeBasePath.replace(/\/$/, '')}/${entry.name}`,
      });
    }
  }

  return children.sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position;
    return a.label.localeCompare(b.label, undefined, { numeric: true });
  });
}

function renderTopicIcon(topicId) {
  const meta = TOPIC_METADATA[topicId];
  if (!meta) return '';
  return `<svg class="h-6 w-6 flex-shrink-0" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#eff6ff" />${meta.icon}</svg>`;
}

/**
 * Generates the two-column PMBOK 8 navbar dropdown HTML with all topics in the
 * left column and their 1st-layer child pages in the right column.
 */
function buildPmbokDropdownHTML({ topics, rootDir, prefixRootRelativePaths }) {
  const enrichedTopics = topics.map((topic) => {
    const meta = TOPIC_METADATA[topic.id] || {};
    const topicDir = path.resolve(rootDir, topic.path);
    const label = meta.label || topic.id;
    const children = getFirstLayerChildren(topicDir, topic.routeBasePath);
    return {
      ...topic,
      label,
      children,
    };
  });

  const leftItems = enrichedTopics
    .map(
      (topic) => `      <a
        data-dropdown-pmbok-menu="${escapeHtml(topic.id)}"
        onfocus="document.body.setAttribute('data-pmbok-menu', '${escapeHtml(topic.id)}')"
        onmouseover="document.body.setAttribute('data-pmbok-menu', '${escapeHtml(topic.id)}')"
        class="flex cursor-pointer items-center justify-start gap-2.5 border-none bg-transparent py-1 text-black dark:text-white"
        href="${escapeHtml(topic.routeBasePath)}"
      >
        <div class="flex-shrink-0">
          ${renderTopicIcon(topic.id)}
        </div>
        <div class="text-sm font-semibold leading-snug">${escapeHtml(topic.label)}</div>
      </a>`,
    )
    .join('\n');

  const rightPanels = enrichedTopics
    .map((topic) => {
      if (topic.children.length === 0) {
        return `      <div class="flex flex-col gap-2" data-dropdown-pmbok="${escapeHtml(topic.id)}"></div>`;
      }

      const items = topic.children
        .map(
          (child) => `            <li>
              <a href="${escapeHtml(child.href)}" class="sdk-link">
                ${escapeHtml(child.label)}
              </a>
            </li>`,
        )
        .join('\n');

      return `      <div class="flex flex-col gap-2" data-dropdown-pmbok="${escapeHtml(topic.id)}">
        <div class="flex flex-1 flex-col">
          <h3 class="!mb-0.5">${escapeHtml(topic.label)}</h3>
          <ul class="sdk-ul">
${items}
          </ul>
        </div>
      </div>`;
    })
    .join('\n');

  const html = `<div class="sdks-dropdown pmbok-dropdown-menu flex max-w-lg flex-col rounded-2xl lg:min-w-[768px]">
  <div class="flex flex-col bg-secondary-800 p-4 lg:min-h-[300px] lg:flex-row">
    <div class="flex flex-1 flex-col gap-2 rounded-xl bg-secondary-1000 p-5">
${leftItems}
    </div>
    <div class="flex-1 p-6">
${rightPanels}
    </div>
  </div>
</div>`;

  return typeof prefixRootRelativePaths === 'function'
    ? prefixRootRelativePaths(html)
    : html;
}

module.exports = { buildPmbokDropdownHTML };
