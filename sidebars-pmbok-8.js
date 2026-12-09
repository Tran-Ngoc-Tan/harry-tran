// @ts-check
const sitePageConfig = require('./config.json');

const isRemote =
  process.env.SITE_ENV === 'remote' ||
  (process.env.SITE_ENV !== 'local' && process.env.GITHUB_ACTIONS === 'true');
const activeEnv = isRemote ? 'remote' : 'local';
const envConfig = sitePageConfig.environments?.[activeEnv] ?? {};
const isDocEnabled = (docId) => envConfig.docs?.[docId] !== false;

const pmbokTopics = [
  {
    docId: 'pmbok-8-intro',
    label: 'Introduction to Project Management',
    href: '/pmbok-8/introduction-to-project-management',
  },
  {
    docId: 'pmbok-8-terms',
    label: 'Project Management Terms',
    href: '/pmbok-8/project-management-terms',
  },
  {
    docId: 'pmbok-8-principles',
    label: 'Project Management Principles',
    href: '/pmbok-8/project-management-principles',
  },
  {
    docId: 'pmbok-8-approaches',
    label: 'Project Approaches',
    href: '/pmbok-8/project-approaches',
  },
  {
    docId: 'pmbok-8-performance',
    label: 'Project Performance Domains',
    href: '/pmbok-8/project-performance-domains',
  },
  {
    docId: 'pmbok-8-ittos',
    label: 'Project Common ITTOs',
    href: '/pmbok-8/project-common-ittos',
  },
  {
    docId: 'pmbok-8-processes',
    label: 'Project Processes',
    href: '/pmbok-8/project-processes',
  },
  {
    docId: 'pmbok-8-agile',
    label: 'Agile Mindset and Leadership',
    href: '/pmbok-8/agile-mindset-and-leadership',
  },
  {
    docId: 'pmbok-8-ai',
    label: 'AI in Project Management',
    href: '/pmbok-8/ai-in-project-management',
  },
];

/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  tutorialSidebar: [
    {
      type: 'doc',
      id: 'index',
      label: 'PMBOK 8',
    },
    ...pmbokTopics
      .filter((topic) => isDocEnabled(topic.docId))
      .map(({ docId, label, href }) => ({
        type: 'link',
        label,
        href,
        className: `pmbok-sidebar-subpage pmbok-sidebar-subpage--${docId}`,
      })),
  ],
};

module.exports = sidebars;
