// @ts-check
const { getSiteEnvConfig } = require('./plugins/site-env.cjs');
const { PMBOK_SIDEBAR_TOPICS } = require('./plugins/pmbok-topics.cjs');

const { isDocEnabled } = getSiteEnvConfig();

/** @type {import('@docusaurus/plugin-content-docs').SidebarsConfig} */
const sidebars = {
  tutorialSidebar: [
    {
      type: 'doc',
      id: 'index',
      label: 'PMBOK 8',
    },
    ...PMBOK_SIDEBAR_TOPICS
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
