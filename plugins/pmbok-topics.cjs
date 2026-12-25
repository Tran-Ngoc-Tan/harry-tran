// @ts-check

/**
 * Single source of truth for PMBOK 8 topic sections.
 * Tuple format: [id, routeSlug, label, svgIconMarkup]
 */
const PMBOK_TOPICS = [
  [
    'pmbok-8-intro',
    'introduction-to-project-management',
    'Introduction to Project Management',
    `<path d="M32 9v4m-12-1 2.5 3m19-3L39 15" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" /><path d="M23 23a9 9 0 1 1 18 0c0 3-2 4-3 6H26c-1-2-3-3-3-6Z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.5" /><path d="M15 31h15c2 0 3 1 3 3v17c-2-2-4-3-7-3H15V31Zm34 0H34c-2 0-3 1-3 3v17c2-2 4-3 7-3h11V31Z" fill="#fff" stroke="#0757b8" stroke-width="2" stroke-linejoin="round" /><path d="M20 37h7m-7 5h7m14-5h-5m5 5h-5" stroke="#1683e8" stroke-width="1.7" stroke-linecap="round" />`,
  ],
  [
    'pmbok-8-terms',
    'project-management-terms',
    'Project Management Terms',
    `<path d="m32 10 2 2 4-.5 1-3 4 1-.2 3.2 3 2.5 3-1.1 2 3.6-2.5 2.1.1 4 2.5 2-1.7 3.7-3.1-.7-3 2.5-.1 3.2-4 .8-1.2-2.9-3.9-1-2.4 2-3.2-2.6 1.4-2.9-1.8-3.5-3.1-.7v-4l3.1-.8 1.7-3.5-1.4-2.9 3.1-2.7 2.5 2 3.8-.9Z" fill="#1683e8" /><circle cx="40" cy="24" r="7" fill="#eff6ff" /><circle cx="18" cy="35" r="4.5" fill="#1683e8" /><circle cx="32" cy="33" r="5.5" fill="#1683e8" /><circle cx="46" cy="35" r="4.5" fill="#1683e8" /><path d="M9 49c0-5 4-8 9-8s9 3 9 8v2H9v-2Zm13 1c0-6 4-10 10-10s10 4 10 10v1H22v-1Zm13-1c0-5 4-8 9-8s9 3 9 8v2H35v-2Z" fill="#60b5f6" stroke="#0757b8" stroke-width="1.5" />`,
  ],
  [
    'pmbok-8-principles',
    'project-management-principles',
    'Project Management Principles',
    `<path d="M32 13v36m-17-28h34M18 21 9 38h18L18 21Zm28 0-9 17h18L46 21Z" fill="#fbbf24" stroke="#0757b8" stroke-width="2" stroke-linejoin="round" /><circle cx="32" cy="12" r="3" fill="#1683e8" /><path d="M24 52h16m-8-3v3m-12 3h24" stroke="#1683e8" stroke-width="3" stroke-linecap="round" />`,
  ],
  [
    'pmbok-8-approaches',
    'project-approaches',
    'Project Approaches',
    `<circle cx="31" cy="34" r="20" fill="#fff" stroke="#fb7185" stroke-width="6" /><circle cx="31" cy="34" r="11" fill="none" stroke="#fb7185" stroke-width="5" /><circle cx="31" cy="34" r="3.5" fill="#0757b8" /><path d="m32 33 17-17m-5 0h8v8" fill="none" stroke="#0757b8" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" /><path d="M49 10h8v8l-9 1-5-5 1-9h5v5Z" fill="#fbbf24" />`,
  ],
  [
    'pmbok-8-performance',
    'project-performance-domains',
    'Project Performance Domains',
    `<rect x="10" y="39" width="12" height="14" rx="2" fill="#1683e8" /><rect x="27" y="31" width="12" height="22" rx="2" fill="#1683e8" /><rect x="44" y="21" width="11" height="32" rx="2" fill="#1683e8" /><path d="M12 33c12-2 22-8 35-20m-8 1 9-2-2 9" fill="none" stroke="#22c55e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /><path d="M8 54h49" stroke="#0757b8" stroke-width="2" stroke-linecap="round" />`,
  ],
  [
    'pmbok-8-ittos',
    'project-common-ittos',
    'Project Common ITTOs',
    `<rect x="14" y="14" width="36" height="41" rx="4" fill="#fff" stroke="#0757b8" stroke-width="2.5" /><rect x="25" y="10" width="14" height="8" rx="3" fill="#1683e8" /><path d="m20 29 3 3 5-6m-8 14 3 3 5-6m-8 14 3 3 5-6" fill="none" stroke="#22c55e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" /><path d="M34 29h10m-10 11h10m-10 11h10" stroke="#0757b8" stroke-width="2.5" stroke-linecap="round" />`,
  ],
  [
    'pmbok-8-processes',
    'project-processes',
    'Project Processes',
    `<rect x="23" y="8" width="18" height="10" rx="3" fill="#60b5f6" stroke="#0757b8" stroke-width="1.8" /><path d="M32 18v8m0 0H16v8m16-8h16v8" fill="none" stroke="#0757b8" stroke-width="2.5" stroke-linecap="round" /><path d="m32 22 7 6-7 7-7-7 7-6Z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.5" /><rect x="7" y="35" width="18" height="10" rx="3" fill="#60b5f6" stroke="#0757b8" stroke-width="1.8" /><rect x="39" y="35" width="18" height="10" rx="3" fill="#60b5f6" stroke="#0757b8" stroke-width="1.8" />`,
  ],
  [
    'pmbok-8-agile',
    'agile-mindset-and-leadership',
    'Agile Mindset and Leadership',
    `<path d="M32 12v15" stroke="#1683e8" stroke-width="2.5" /><path d="m32 14 15 3-15 5V14Z" fill="#ef4444" /><path d="m32 29-8 9h16l-8-9Z" fill="#60b5f6" /><circle cx="17" cy="40" r="4.5" fill="#1683e8" /><circle cx="32" cy="38" r="5.5" fill="#1683e8" /><circle cx="47" cy="40" r="4.5" fill="#1683e8" /><path d="M7 52c0-5 4-8 10-8s10 3 10 8v2H7v-2Zm15 0c0-6 4-10 10-10s10 4 10 10v2H22v-2Zm15 0c0-5 4-8 10-8s10 3 10 8v2H37v-2Z" fill="#60b5f6" stroke="#0757b8" stroke-width="1.5" />`,
  ],
  [
    'pmbok-8-ai',
    'ai-in-project-management',
    'AI in Project Management',
    `<rect x="18" y="18" width="28" height="28" rx="5" fill="#fff" stroke="#7c3aed" stroke-width="2.5" /><path d="M24 12v6m8-9v9m8-6v6m-16 28v6m8-6v9m8-9v6M12 24h6m-9 8h9m-6 8h6m28-16h6m-6 8h9m-9 8h6" stroke="#7c3aed" stroke-width="2.5" stroke-linecap="round" /><text x="32" y="36" text-anchor="middle" fill="#0757b8" font-size="12" font-weight="700">AI</text>`,
  ],
];

const PMBOK_DOCS_PLUGINS = PMBOK_TOPICS.map(([id, slug]) => ({
  id,
  path: `docs/${id}`,
  routeBasePath: `/pmbok-8/${slug}`,
}));

const PMBOK_SIDEBAR_TOPICS = PMBOK_TOPICS.map(([docId, slug, label]) => ({
  docId,
  label,
  href: `/pmbok-8/${slug}`,
}));

const PMBOK_TOPIC_METADATA = Object.fromEntries(
  PMBOK_TOPICS.map(([id, , label, icon]) => [id, { label, icon }]),
);

module.exports = {
  PMBOK_TOPICS,
  PMBOK_DOCS_PLUGINS,
  PMBOK_SIDEBAR_TOPICS,
  PMBOK_TOPIC_METADATA,
};
