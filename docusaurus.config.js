const { themes } = require('prism-react-renderer');
const path = require('path');
const { pathToFileURL } = require('url');
const sitePageConfig = require('./config.json');

const isRemote =
  process.env.SITE_ENV === 'remote' ||
  (process.env.SITE_ENV !== 'local' &&
    (process.env.GITHUB_ACTIONS === 'true' ||
      process.env.WORKERS_CI === '1' ||
      process.env.CI === 'true'));
const activeEnv = isRemote ? 'remote' : 'local';
const envConfig = sitePageConfig.environments?.[activeEnv] ?? {};

const isGitHubPages =
  process.env.DEPLOY_TARGET === 'github-pages' ||
  (process.env.DEPLOY_TARGET !== 'cloudflare' &&
    process.env.GITHUB_ACTIONS === 'true');

const siteUrl =
  process.env.SITE_URL ||
  (isGitHubPages
    ? 'https://tran-ngoc-tan.github.io'
    : 'https://tranngoctan.io.vn');

const isPageEnabled = (key) => envConfig.pages?.[key] !== false;
const isDocEnabled = (docId) => envConfig.docs?.[docId] !== false;

const defaultPageExcludes = [
  '**/_*.{js,jsx,ts,tsx,md,mdx}',
  '**/_*/**',
  '**/*.test.{js,jsx,ts,tsx}',
  '**/__tests__/**',
];

const pageExcludeMap = {
  index: 'index.{js,jsx,ts,tsx,md,mdx}',
  about: 'about.{js,jsx,ts,tsx,md,mdx}',
  'my-personal-branding-page':
    'my-personal-branding-page.{js,jsx,ts,tsx,md,mdx}',
  faq: 'faq.{js,jsx,ts,tsx,md,mdx}',
  'getting-started': 'getting-started.{js,jsx,ts,tsx,md,mdx}',
  'release-notes': 'release-notes/**',
  editor: 'editor.{js,jsx,ts,tsx,md,mdx}',
  'editor-settings': 'editor-settings.{js,jsx,ts,tsx,md,mdx}',
};

const pageExcludes = [
  ...defaultPageExcludes,
  ...Object.entries(pageExcludeMap)
    .filter(([key]) => !isPageEnabled(key))
    .map(([, glob]) => glob),
];

const code_themes = {
  light: themes.github,
  dark: themes.dracula,
};

const rawBaseUrl =
  process.env.BASE_URL || (isGitHubPages ? '/harry-tran/' : '/');
const trimmedBaseUrl = rawBaseUrl.replace(/^\/+|\/+$/g, '');
const baseUrl = trimmedBaseUrl ? `/${trimmedBaseUrl}/` : '/';

const editUrl =
  process.env.NODE_ENV === 'production'
    ? 'https://github.com/tran-ngoc-tan/harry-tran/tree/main/'
    : `${pathToFileURL(path.resolve(__dirname, '..')).href}/`;

const withBaseUrl = (assetPath) => `${baseUrl}${assetPath.replace(/^\//, '')}`;

/**
 * Docusaurus prefixes Markdown asset URLs with `baseUrl`, but raw MDX JSX
 * attributes bypass that handling. Keep root-relative assets in raw <img>
 * elements working in both the local site and the GitHub Pages deployment.
 */
const prefixRootRelativeMdxAssetUrls = () => (tree) => {
  const visit = (node) => {
    if (
      (node.type === 'mdxJsxFlowElement' ||
        node.type === 'mdxJsxTextElement') &&
      node.name === 'img'
    ) {
      node.attributes?.forEach((attribute) => {
        if (
          attribute.type === 'mdxJsxAttribute' &&
          attribute.name === 'src' &&
          typeof attribute.value === 'string' &&
          attribute.value.startsWith('/') &&
          !attribute.value.startsWith('//') &&
          !attribute.value.startsWith(baseUrl)
        ) {
          attribute.value = withBaseUrl(attribute.value);
        }
      });
    }

    node.children?.forEach(visit);
  };

  visit(tree);
};

const prefixRootRelativePaths = (html) =>
  html
    .replace(/(href|src)="\/(?!\/)([^"]*)"/g, (_, attr, path) => {
      return `${attr}="${withBaseUrl(`/${path}`)}"`;
    })
    .replace(/(href|src)='\/(?!\/)([^']*)'/g, (_, attr, path) => {
      return `${attr}='${withBaseUrl(`/${path}`)}'`;
    });

/** @type {import('@docusaurus/types').Config} */
const meta = {
  title: 'Harry Tran',
  tagline:
    'Technical Project Manager & Scrum Master — Driving tech delivery through data-driven & AI innovation.',
  url: siteUrl,
  baseUrl,
  favicon: 'ht-favicon.svg',
  onBrokenLinks: 'warn',
  onBrokenAnchors: 'warn',
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },
};

/** @type {import('@docusaurus/plugin-content-docs').Options[]} */
const docs = [
  // PMBOK 8 — root landing
  {
    id: 'pmbok-8',
    path: 'docs/pmbok-8',
    routeBasePath: '/pmbok-8',
    sidebarPath: require.resolve('./sidebars-pmbok-8.js'),
  },

  // PMBOK 8 — topic plugins (each has its own sidebar)
  {
    id: 'pmbok-8-intro',
    path: 'docs/pmbok-8-intro',
    routeBasePath: '/pmbok-8/introduction-to-project-management',
  },
  {
    id: 'pmbok-8-terms',
    path: 'docs/pmbok-8-terms',
    routeBasePath: '/pmbok-8/project-management-terms',
  },
  {
    id: 'pmbok-8-principles',
    path: 'docs/pmbok-8-principles',
    routeBasePath: '/pmbok-8/project-management-principles',
  },
  {
    id: 'pmbok-8-approaches',
    path: 'docs/pmbok-8-approaches',
    routeBasePath: '/pmbok-8/project-approaches',
  },
  {
    id: 'pmbok-8-performance',
    path: 'docs/pmbok-8-performance',
    routeBasePath: '/pmbok-8/project-performance-domains',
  },
  {
    id: 'pmbok-8-ittos',
    path: 'docs/pmbok-8-ittos',
    routeBasePath: '/pmbok-8/project-common-ittos',
  },
  {
    id: 'pmbok-8-processes',
    path: 'docs/pmbok-8-processes',
    routeBasePath: '/pmbok-8/project-processes',
  },
  {
    id: 'pmbok-8-agile',
    path: 'docs/pmbok-8-agile',
    routeBasePath: '/pmbok-8/agile-mindset-and-leadership',
  },
  {
    id: 'pmbok-8-ai',
    path: 'docs/pmbok-8-ai',
    routeBasePath: '/pmbok-8/ai-in-project-management',
  },
];

/** @type {import('@docusaurus/plugin-content-docs').Options} */
const defaultSettings = {
  breadcrumbs: true,
  editUrl,
  showLastUpdateTime: process.env.GITHUB_ACTIONS !== 'true',
  sidebarCollapsible: true,
  remarkPlugins: [prefixRootRelativeMdxAssetUrls],
  sidebarPath: require.resolve('./sidebars-default.js'),
};

/**
 * Create a section
 * @param {import('@docusaurus/plugin-content-docs').Options} options
 */
function create_doc_plugin({
  sidebarPath = require.resolve('./sidebars-default.js'),
  ...options
}) {
  return [
    '@docusaurus/plugin-content-docs',
    /** @type {import('@docusaurus/plugin-content-docs').Options} */
    ({
      ...defaultSettings,
      sidebarPath,
      ...options,
    }),
  ];
}

const { webpackPlugin } = require('./plugins/webpack-plugin.cjs');
const tailwindPlugin = require('./plugins/tailwind-plugin.cjs');
const localEditorApiPlugin = require('./plugins/local-editor-api.cjs');
const docs_plugins = docs
  .filter((doc) => isDocEnabled(doc.id))
  .map((doc) => create_doc_plugin(doc));

const plugins = [
  tailwindPlugin,
  ...docs_plugins,
  webpackPlugin,
  localEditorApiPlugin,
];

const { buildPmbokDropdownHTML } = require('./plugins/pmbok-dropdown.cjs');
const fs = require('fs');
const sdksHTML = prefixRootRelativePaths(
  fs.readFileSync('./src/snippets/sdks.html', 'utf-8'),
);
const resourcesHTML = prefixRootRelativePaths(
  fs.readFileSync('./src/snippets/resources.html', 'utf-8'),
);
const pmbokHTML = buildPmbokDropdownHTML({
  topics: docs.filter((doc) => doc.id !== 'pmbok-8' && isDocEnabled(doc.id)),
  rootDir: __dirname,
  prefixRootRelativePaths,
});

/** @type {import('@docusaurus/types').Config} */
const config = {
  ...meta,
  plugins,
  future: {
    experimental_faster: true,
  },

  trailingSlash: false,
  themes: ['@docusaurus/theme-live-codeblock', '@docusaurus/theme-mermaid'],
  clientModules: [
    require.resolve('./src/client/set-framework.js'),
  ],
  scripts: [{ src: 'https://cdn.statuspage.io/se-v2.js', async: true }],
  markdown: {
    mermaid: true,
  },
  presets: [
    [
      '@docusaurus/preset-classic',
      /** @type {import('@docusaurus/preset-classic').Options} */
      ({
        docs: false,
        blog: false,
        pages: {
          exclude: pageExcludes,
        },
        theme: {
          customCss: [require.resolve('./src/css/custom.css')],
        },
        sitemap: {
          ignorePatterns: ['**/tags/**', '/api/*'],
        },
        googleTagManager: {
          containerId: 'GTM-5FDFFSS',
        },
      }),
    ],
  ],

  themeConfig:
    /** @type {import('@docusaurus/preset-classic').ThemeConfig} */
    ({
      image: 'img/og-landing-card.png',
      colorMode: {
        defaultMode: 'light',
        respectPrefersColorScheme: true,
      },
      docs: {
        sidebar: {
          autoCollapseCategories: true,
          hideable: true,
        },
      },
      navbar: {
        logo: {
          href: baseUrl,
          src: 'logo/light.svg',
          srcDark: 'logo/dark.svg',
          alt: 'Dyte Documentation | Dyte Docs',
          height: '40px',
          width: '101px',
        },
        items: [
          ...(isDocEnabled('pmbok-8')
            ? [
                {
                  label: 'PMBOK 8',
                  type: 'dropdown',
                  to: '/pmbok-8',
                  className: 'dyte-dropdown pmbok-dropdown',
                  items: [
                    {
                      type: 'html',
                      value: pmbokHTML,
                      className: 'dyte-dropdown',
                    },
                  ],
                },
              ]
            : []),
          {
            label: 'SDKs',
            type: 'dropdown',
            className: 'dyte-dropdown',
            items: [
              {
                type: 'html',
                value: sdksHTML,
                className: 'dyte-dropdown',
              },
            ],
          },
          {
            label: 'Resources',
            type: 'dropdown',
            className: 'dyte-dropdown resources-dropdown',
            items: [
              {
                type: 'html',
                value: resourcesHTML,
                className: 'dyte-dropdown',
              },
            ],
          },
          {
            label: 'Support',
            to: 'https://dyte.io/contact?type=docs',
          },
          ...(isPageEnabled('editor-settings')
            ? [
                {
                  label: 'Editor settings',
                  to: '/editor-settings',
                },
              ]
            : []),

          {
            type: 'search',
            position: 'right',
          },
        ],
      },
      footer: {
        logo: {
          href: '/',
          src: 'logo/light.svg',
          srcDark: 'logo/dark.svg',
          alt: 'Dyte Documentation | Dyte Docs',
          height: '36px',
        },
        links: [
          {
            title: 'Product',
            items: [
              {
                label: 'Demo',
                href: 'https://app.dyte.io',
              },
              {
                label: 'Developer Portal',
                href: 'https://dev.dyte.io',
              },
              {
                label: 'Pricing',
                href: 'https://dyte.io/#pricing',
              },
            ],
          },
          {
            title: 'Company',
            items: [
              {
                label: 'About Us',
                href: 'https://dyte.io',
              },
              {
                label: 'Join Us',
                href: 'https://dyte.freshteam.com/jobs',
              },
              {
                label: 'Privacy Policy',
                href: 'https://dyte.io/privacy-policy',
              },
              {
                label: 'Contact Us',
                href: 'https://dyte.io/contact',
              },
            ],
          },
          {
            title: 'Resources',
            items: [
              {
                label: 'Documentation',
                href: '/',
              },
              {
                label: 'Blog',
                href: 'https://dyte.io/blog',
              },
            ],
          },
        ],
        copyright: 'Copyright © Dyte since 2023. All rights reserved.',
      },
      prism: {
        theme: code_themes.light,
        darkTheme: code_themes.dark,
        additionalLanguages: [
          'dart',
          'ruby',
          'groovy',
          'kotlin',
          'java',
          'swift',
          'objectivec',
          'json',
          'bash',
        ],
        magicComments: [
          {
            className: 'theme-code-block-highlighted-line',
            line: 'highlight-next-line',
            block: { start: 'highlight-start', end: 'highlight-end' },
          },
          {
            className: 'code-block-error-line',
            line: 'highlight-next-line-error',
          },
        ],
      },
      algolia: {
        appId: 'HL0HSV62RK',
        apiKey: '72ebf02146698733b7114c7b36da0945',
        indexName: 'docs',
        contextualSearch: true,
        searchParameters: {},
      },
    }),

  // webpack: {
  //   jsLoader: (isServer) => ({
  //     loader: require.resolve('swc-loader'),
  //     options: {
  //       jsc: {
  //         parser: {
  //           syntax: 'typescript',
  //           tsx: true,
  //         },
  //         target: 'es2017',
  //       },
  //       module: {
  //         type: isServer ? 'commonjs' : 'es6',
  //       },
  //     },
  //   }),
  // },
};

module.exports = {
  ...config,
  title: 'Tan (Harry) Tran | Technical Project Manager',
  url: siteUrl,
  baseUrl,
  projectName: 'harry-tran', // Tên repo GitHub của bạn
  organizationName: 'tran-ngoc-tan', // Username GitHub của bạn
  trailingSlash: false,
  customFields: {
    activeEnv,
    showMyLearning: envConfig.features?.showMyLearning ?? !isRemote,
    enabledPages: envConfig.pages ?? {},
    enabledDocs: envConfig.docs ?? {},
  },
};
