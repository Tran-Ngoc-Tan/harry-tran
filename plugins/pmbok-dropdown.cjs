const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

const TOPIC_METADATA = {
  'pmbok-8-intro': {
    label: 'Introduction to Project Management',
    icon: `<path d="M32 9v4m-12-1 2.5 3m19-3L39 15" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" /><path d="M23 23a9 9 0 1 1 18 0c0 3-2 4-3 6H26c-1-2-3-3-3-6Z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.5" /><path d="M15 31h15c2 0 3 1 3 3v17c-2-2-4-3-7-3H15V31Zm34 0H34c-2 0-3 1-3 3v17c2-2 4-3 7-3h11V31Z" fill="#fff" stroke="#0757b8" stroke-width="2" stroke-linejoin="round" /><path d="M20 37h7m-7 5h7m14-5h-5m5 5h-5" stroke="#1683e8" stroke-width="1.7" stroke-linecap="round" />`,
  },
  'pmbok-8-terms': {
    label: 'Project Management Terms',
    icon: `<path d="m32 10 2 2 4-.5 1-3 4 1-.2 3.2 3 2.5 3-1.1 2 3.6-2.5 2.1.1 4 2.5 2-1.7 3.7-3.1-.7-3 2.5-.1 3.2-4 .8-1.2-2.9-3.9-1-2.4 2-3.2-2.6 1.4-2.9-1.8-3.5-3.1-.7v-4l3.1-.8 1.7-3.5-1.4-2.9 3.1-2.7 2.5 2 3.8-.9Z" fill="#1683e8" /><circle cx="40" cy="24" r="7" fill="#eff6ff" /><circle cx="18" cy="35" r="4.5" fill="#1683e8" /><circle cx="32" cy="33" r="5.5" fill="#1683e8" /><circle cx="46" cy="35" r="4.5" fill="#1683e8" /><path d="M9 49c0-5 4-8 9-8s9 3 9 8v2H9v-2Zm13 1c0-6 4-10 10-10s10 4 10 10v1H22v-1Zm13-1c0-5 4-8 9-8s9 3 9 8v2H35v-2Z" fill="#60b5f6" stroke="#0757b8" stroke-width="1.5" />`,
  },
  'pmbok-8-principles': {
    label: 'Project Management Principles',
    icon: `<path d="M32 13v36m-17-28h34M18 21 9 38h18L18 21Zm28 0-9 17h18L46 21Z" fill="#fbbf24" stroke="#0757b8" stroke-width="2" stroke-linejoin="round" /><circle cx="32" cy="12" r="3" fill="#1683e8" /><path d="M24 52h16m-8-3v3m-12 3h24" stroke="#1683e8" stroke-width="3" stroke-linecap="round" />`,
  },
  'pmbok-8-approaches': {
    label: 'Project Approaches',
    icon: `<circle cx="31" cy="34" r="20" fill="#fff" stroke="#fb7185" stroke-width="6" /><circle cx="31" cy="34" r="11" fill="none" stroke="#fb7185" stroke-width="5" /><circle cx="31" cy="34" r="3.5" fill="#0757b8" /><path d="m32 33 17-17m-5 0h8v8" fill="none" stroke="#0757b8" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" /><path d="M49 10h8v8l-9 1-5-5 1-9h5v5Z" fill="#fbbf24" />`,
  },
  'pmbok-8-performance': {
    label: 'Project Performance Domains',
    icon: `<rect x="10" y="39" width="12" height="14" rx="2" fill="#1683e8" /><rect x="27" y="31" width="12" height="22" rx="2" fill="#1683e8" /><rect x="44" y="21" width="11" height="32" rx="2" fill="#1683e8" /><path d="M12 33c12-2 22-8 35-20m-8 1 9-2-2 9" fill="none" stroke="#22c55e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /><path d="M8 54h49" stroke="#0757b8" stroke-width="2" stroke-linecap="round" />`,
  },
  'pmbok-8-ittos': {
    label: 'Project Common ITTOs',
    icon: `<rect x="14" y="14" width="36" height="41" rx="4" fill="#fff" stroke="#0757b8" stroke-width="2.5" /><rect x="25" y="10" width="14" height="8" rx="3" fill="#1683e8" /><path d="m20 29 3 3 5-6m-8 14 3 3 5-6m-8 14 3 3 5-6" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" /><path d="M34 29h10m-10 11h10m-10 11h10" stroke="#0757b8" stroke-width="2.5" stroke-linecap="round" />`,
  },
  'pmbok-8-processes': {
    label: 'Project Processes',
    icon: `<rect x="23" y="8" width="18" height="10" rx="3" fill="#60b5f6" stroke="#0757b8" stroke-width="1.8" /><path d="M32 18v8m0 0H16v8m16-8h16v8" fill="none" stroke="#0757b8" stroke-width="2.5" stroke-linecap="round" /><path d="m32 22 7 6-7 7-7-7 7-6Z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.5" /><rect x="7" y="35" width="18" height="10" rx="3" fill="#60b5f6" stroke="#0757b8" stroke-width="1.8" /><rect x="39" y="35" width="18" height="10" rx="3" fill="#60b5f6" stroke="#0757b8" stroke-width="1.8" />`,
  },
  'pmbok-8-agile': {
    label: 'Agile Mindset and Leadership',
    icon: `<path d="M32 12v15" stroke="#1683e8" stroke-width="2.5" /><path d="m32 14 15 3-15 5V14Z" fill="#ef4444" /><path d="m32 29-8 9h16l-8-9Z" fill="#60b5f6" /><circle cx="17" cy="40" r="4.5" fill="#1683e8" /><circle cx="32" cy="38" r="5.5" fill="#1683e8" /><circle cx="47" cy="40" r="4.5" fill="#1683e8" /><path d="M7 52c0-5 4-8 10-8s10 3 10 8v2H7v-2Zm15 0c0-6 4-10 10-10s10 4 10 10v2H22v-2Zm15 0c0-5 4-8 10-8s10 3 10 8v2H37v-2Z" fill="#60b5f6" stroke="#0757b8" stroke-width="1.5" />`,
  },
  'pmbok-8-ai': {
    label: 'AI in Project Management',
    icon: `<rect x="18" y="18" width="28" height="28" rx="5" fill="#fff" stroke="#7c3aed" stroke-width="2.5" /><path d="M24 12v6m8-9v9m8-6v6m-16 28v6m8-6v9m8-9v6M12 24h6m-9 8h9m-6 8h6m28-16h6m-6 8h9m-9 8h6" stroke="#7c3aed" stroke-width="2.5" stroke-linecap="round" /><text x="32" y="36" text-anchor="middle" fill="#0757b8" font-size="12" font-weight="700">AI</text>`,
  },
};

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
