const { themes } = require('prism-react-renderer');
const path = require('path');
const { pathToFileURL } = require('url');

const code_themes = {
  light: themes.github,
  dark: themes.dracula,
};

const baseUrl = '/harry-tran/';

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
    'Explore comprehensive documentation for Dyte, including guides, references, and best practices.',
  url: 'https://tran-ngoc-tan.github.io',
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
  // Web UI Kits
  {
    id: 'project-performance-domains',
    path: 'docs/project-performance-domains',
    routeBasePath: '/project-performance-domains',
    versions: {
      current: {
        label: '1.x.x',
      },
    },
  },
  {
    id: 'project-management-principles',
    path: 'docs/project-management-principles',
    routeBasePath: '/project-management-principles',
    versions: {
      current: {
        label: '1.x.x',
      },
    },
  },
  {
    id: 'project-approaches',
    path: 'docs/project-approaches',
    routeBasePath: '/project-approaches',
    versions: {
      current: {
        label: '1.x.x',
      },
    },
  },

  // PMBOK 8 — root landing
  {
    id: 'pmbok-8',
    path: 'docs/pmbok-8',
    routeBasePath: '/pmbok-8',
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
  // React Web Core
  {
    id: 'project-management-terms',
    path: 'docs/project-management-terms',
    routeBasePath: '/project-management-terms',
    versions: {
      current: {
        label: '2.x.x',
      },
    },
  },
];

/** @type {import('@docusaurus/plugin-content-docs').Options} */
const defaultSettings = {
  breadcrumbs: true,
  editUrl,
  showLastUpdateTime: true,
  sidebarCollapsible: true,
  remarkPlugins: [
    [require('@docusaurus/remark-plugin-npm2yarn'), { sync: true }],
    prefixRootRelativeMdxAssetUrls,
  ],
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
const docs_plugins = docs.map((doc) => create_doc_plugin(doc));

const plugins = [
  tailwindPlugin,
  ...docs_plugins,
  webpackPlugin,
  localEditorApiPlugin,
  [
    '@docusaurus/plugin-client-redirects',
    {
      createRedirects(path) {
        if (path === '/project-management-terms') {
          return ['/react-web-core'];
        }
        if (path.startsWith('/project-management-terms')) {
          return [path.replace('/project-management-terms', '/react-web-core')];
        }
        if (path === '/project-management-principles') {
          return ['/react-ui-kit'];
        }
        if (path.startsWith('/project-management-principles')) {
          return [
            path.replace('/project-management-principles', '/react-ui-kit'),
          ];
        }
        if (path === '/project-approaches') {
          return ['/angular-ui-kit'];
        }
        if (path.startsWith('/project-approaches')) {
          return [path.replace('/project-approaches', '/angular-ui-kit')];
        }
        if (path === '/project-performance-domains') {
          return ['/ui-kit'];
        }
        if (path.startsWith('/project-performance-domains')) {
          return [path.replace('/project-performance-domains', '/ui-kit')];
        }
        if (path === '/pmbok-8') {
          return ['/introduction-to-project-management', '/web-core'];
        }
        if (path.startsWith('/pmbok-8')) {
          return [
            path.replace('/pmbok-8', '/introduction-to-project-management'),
            path.replace('/pmbok-8', '/web-core'),
          ];
        }
        return undefined; // Return a falsy value: no redirect created
      },
    },
  ],
];

const fs = require('fs');
const sdksHTML = prefixRootRelativePaths(
  fs.readFileSync('./src/snippets/sdks.html', 'utf-8'),
);
const resourcesHTML = prefixRootRelativePaths(
  fs.readFileSync('./src/snippets/resources.html', 'utf-8'),
);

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
        theme: {
          customCss: [
            require.resolve('./src/css/custom.css'),
            require.resolve('./src/css/api-reference.css'),
          ],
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
      image: 'img/dyte-docs-card.png',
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
          {
            label: 'PMBOK 8',
            to: '/pmbok-8',
            className: 'guides-top-header',
          },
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
            label: 'REST API',
            to: '/api/',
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
          {
            label: 'Editor settings',
            to: '/editor-settings',
          },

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
  url: 'https://tran-ngoc-tan.github.io', // Bắt buộc phải là https://<username>.github.io
  baseUrl, // Bắt buộc phải trùng tên Repo và CÓ 2 DẤU GẠCH CHÉO ở đầu và cuối
  projectName: 'harry-tran', // Tên repo GitHub của bạn
  organizationName: 'tran-ngoc-tan', // Username GitHub của bạn
  trailingSlash: false,
  customFields: {
    showMyLearning: process.env.NODE_ENV !== 'production',
  },
};
