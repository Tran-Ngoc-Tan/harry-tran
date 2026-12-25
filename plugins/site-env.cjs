const sitePageConfig = require('../config.json');

const VALID_ENVS = new Set(['local', 'remote', 'cloudflare']);

const DEFAULT_ROUTING = {
  local: {
    url: 'http://localhost:3000',
    baseUrl: '/',
  },
  remote: {
    url: 'https://tran-ngoc-tan.github.io',
    baseUrl: '/harry-tran/',
  },
  cloudflare: {
    url: 'https://tranngoctan.io.vn',
    baseUrl: '/',
  },
};

function normalizeBaseUrl(rawBaseUrl) {
  const value = String(rawBaseUrl || '/');
  let start = 0;
  let end = value.length;
  while (start < end && value[start] === '/') start += 1;
  while (end > start && value[end - 1] === '/') end -= 1;
  const trimmed = value.slice(start, end);
  return trimmed ? `/${trimmed}/` : '/';
}

function resolveActiveEnv(env = process.env) {
  if (env.SITE_ENV && VALID_ENVS.has(env.SITE_ENV)) {
    return env.SITE_ENV;
  }
  if (env.DEPLOY_TARGET === 'cloudflare') {
    return 'cloudflare';
  }
  if (env.DEPLOY_TARGET === 'github-pages' || env.DEPLOY_TARGET === 'remote') {
    return 'remote';
  }
  if (env.WORKERS_CI === '1' || env.CF_PAGES === '1') {
    return 'cloudflare';
  }
  if (env.GITHUB_ACTIONS === 'true' || env.CI === 'true') {
    return 'remote';
  }
  return 'local';
}

function getSiteEnvConfig(env = process.env) {
  const activeEnv = resolveActiveEnv(env);
  const envConfig = sitePageConfig.environments?.[activeEnv] ?? {};
  const defaults = DEFAULT_ROUTING[activeEnv] ?? DEFAULT_ROUTING.local;

  const isLocal = activeEnv === 'local';
  const isRemote = activeEnv === 'remote';
  const isCloudflare = activeEnv === 'cloudflare';

  const siteUrl = env.SITE_URL || envConfig.routing?.url || defaults.url;
  const baseUrl = normalizeBaseUrl(
    env.BASE_URL || envConfig.routing?.baseUrl || defaults.baseUrl,
  );

  const isPageEnabled = (key) => envConfig.pages?.[key] !== false;
  const isDocEnabled = (docId) => envConfig.docs?.[docId] !== false;

  return {
    activeEnv,
    envConfig,
    isLocal,
    isRemote,
    isCloudflare,
    siteUrl,
    baseUrl,
    isPageEnabled,
    isDocEnabled,
  };
}

module.exports = {
  resolveActiveEnv,
  getSiteEnvConfig,
};
