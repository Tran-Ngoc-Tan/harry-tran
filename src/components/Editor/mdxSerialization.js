import { unified } from 'unified';
import remarkDirective from 'remark-directive';
import remarkMdx from 'remark-mdx';
import remarkFrontmatter from 'remark-frontmatter';
import remarkParse from 'remark-parse';

const opaqueNodeTypes = new Set([
  'mdxFlowExpression',
  'mdxJsxFlowElement',
  'mdxJsxTextElement',
  'mdxTextExpression',
  'mdxjsEsm',
  'containerDirective',
  'leafDirective',
  'toml',
  'textDirective',
  'yaml',
]);
const blockNodeTypes = new Set([
  'containerDirective',
  'leafDirective',
  'mdxFlowExpression',
  'mdxJsxFlowElement',
  'mdxjsEsm',
  'toml',
  'yaml',
]);
const inlineHtmlAttributes = {
  a: new Set(['href', 'rel', 'target', 'title']),
  br: new Set(),
  code: new Set(),
  del: new Set(),
  em: new Set(),
  img: new Set(['src', 'alt', 'title']),
  s: new Set(),
  strong: new Set(),
  u: new Set(),
};

const currentIslandSources = new Map();
const MAX_SOURCES_CACHE = 5000;
let dynamicIslandCounter = 0;

export function getMdxIslandSource(placeholder) {
  if (!placeholder || typeof placeholder !== 'string') return undefined;
  return currentIslandSources.get(placeholder.trim());
}

function createNonce() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 8);
  }
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 8);
}

export function registerMdxIsland(raw, kind = 'block') {
  const prefix = kind === 'block' ? 'MDXBLOCK' : 'MDXINLINE';
  const nonce = createNonce();
  const placeholder = `${prefix}_${nonce}_${dynamicIslandCounter++}_END`;
  currentIslandSources.set(placeholder, raw);
  return { placeholder, raw };
}

export function updateMdxIslandSource(placeholder, raw) {
  if (!placeholder || typeof placeholder !== 'string') return;
  currentIslandSources.set(placeholder.trim(), raw);
}

export function protectMdxSource(source) {
  const tree = unified()
    .use(remarkParse)
    .use(remarkMdx)
    .use(remarkDirective)
    .use(remarkFrontmatter, ['yaml', 'toml'])
    .parse(source);
  const nodes = [];

  function isSafeInlineHtml(node) {
    if (node.type === 'text') return true;
    if (node.type !== 'mdxJsxTextElement') return false;

    const tagName = node.name?.toLowerCase();
    const allowedAttributes = inlineHtmlAttributes[tagName];
    if (!allowedAttributes) return false;

    return (
      (node.attributes || []).every(
        (attribute) =>
          attribute.type === 'mdxJsxAttribute' &&
          allowedAttributes.has(attribute.name) &&
          (typeof attribute.value === 'string' || attribute.value === null),
      ) && (node.children || []).every(isSafeInlineHtml)
    );
  }

function hasCenterOrRightTextAlign(style) {
  if (typeof style !== 'string') return false;
  const parts = style
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  const last = parts[parts.length - 1];
  const colonIdx = last.indexOf(':');
  if (colonIdx === -1) return false;
  const prop = last.slice(0, colonIdx).trim().toLowerCase();
  const value = last.slice(colonIdx + 1).trim().toLowerCase();
  return prop === 'text-align' && (value === 'center' || value === 'right');
}

  function isAlignedHtmlBlock(node) {
    if (
      !['mdxJsxFlowElement', 'mdxJsxTextElement'].includes(node.type) ||
      !/^(?:p|h[1-6])$/i.test(node.name || '')
    ) {
      return false;
    }

    const styleAttribute = node.attributes?.find(
      (attribute) =>
        attribute.type === 'mdxJsxAttribute' && attribute.name === 'style',
    );
    const style = styleAttribute?.value;
    const hasValidAlignment =
      hasCenterOrRightTextAlign(style) ||
      (style?.type === 'mdxJsxAttributeValueExpression' &&
        /^\{\s*textAlign\s*:\s*(['"])(?:center|right)\1\s*\}$/.test(
          style.value,
        ));

    return hasValidAlignment && (node.children || []).every(isSafeInlineHtml);
  }

  function collect(node) {
    if (isAlignedHtmlBlock(node)) return;

    if (opaqueNodeTypes.has(node.type) && node.position) {
      nodes.push({
        type: node.type,
        start: node.position.start.offset,
        end: node.position.end.offset,
        raw: source.slice(node.position.start.offset, node.position.end.offset),
      });
      return;
    }

    for (const child of node.children || []) collect(child);
  }

  collect(tree);
  const nonce = createNonce();
  let markdown = source;
  const islands = [];

  if (currentIslandSources.size > MAX_SOURCES_CACHE) {
    const keysToDelete = Array.from(currentIslandSources.keys()).slice(
      0,
      currentIslandSources.size - 2500,
    );
    for (const key of keysToDelete) {
      currentIslandSources.delete(key);
    }
  }

  nodes
    .sort((left, right) => right.start - left.start)
    .forEach((node, index) => {
      const prefix = blockNodeTypes.has(node.type) ? 'MDXBLOCK' : 'MDXINLINE';
      const placeholder = `${prefix}_${nonce}_${index}_END`;
      markdown =
        markdown.slice(0, node.start) + placeholder + markdown.slice(node.end);
      islands.push({ placeholder, raw: node.raw });
      currentIslandSources.set(placeholder, node.raw);
    });

  markdown = markdown.replace(
    /style=\{\{\s*textAlign\s*:\s*['"](?:center|right)['"]\s*\}\}/g,
    (attribute) =>
      `style="text-align: ${attribute.includes('center') ? 'center' : 'right'};"`,
  );

  return { markdown, islands };
}

export function restoreMdxSource(markdown, islands = []) {
  if (!markdown) return '';

  let result = islands.reduce(
    (source, island) => source.replaceAll(island.placeholder, island.raw),
    markdown,
  );

  // Fallback: replace any remaining placeholder tokens from cached sources
  result = result.replace(
    /(?:MDXBLOCK|MDXINLINE)_[A-Za-z0-9]+_\d+_END/g,
    (token) => {
      const cached = getMdxIslandSource(token);
      return cached !== undefined ? cached : token;
    },
  );

  // Ensure YAML frontmatter starts at the beginning of the file without leading blank lines or whitespace
  if (result.trimStart().startsWith('---')) {
    result = result.trimStart();
  }

  return result;
}
