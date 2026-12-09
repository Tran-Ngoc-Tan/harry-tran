import React from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';
import YouTubeEmbed, { parseYouTubeInput } from '../YouTubeEmbed';
import { getMdxIslandSource, updateMdxIslandSource } from './mdxSerialization';

function escapeMdxAttribute(value) {
  return String(value || '').replaceAll('"', '&quot;');
}

export function buildYouTubeEmbedTag({ url, title = '' }) {
  const escapedUrl = escapeMdxAttribute(url.trim());
  const trimmedTitle = title.trim();
  if (!trimmedTitle) {
    return `<YouTubeEmbed url="${escapedUrl}" />`;
  }
  return `<YouTubeEmbed url="${escapedUrl}" title="${escapeMdxAttribute(trimmedTitle)}" />`;
}

function parseYouTubeEmbedTag(raw) {
  if (typeof raw !== 'string') return null;
  const match = raw.match(/^\s*<YouTubeEmbed\b([\s\S]*?)\/>\s*$/);
  if (!match) return null;

  const attrString = match[1];
  const props = {};
  const allowedStringAttrs = new Set([
    'url',
    'id',
    'title',
    'maxWidth',
    'aspectRatio',
  ]);

  const stringAttrRe = /(\w+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let attrMatch;
  while ((attrMatch = stringAttrRe.exec(attrString)) !== null) {
    const [, name, doubleQuoted, singleQuoted] = attrMatch;
    if (allowedStringAttrs.has(name)) {
      props[name] = (doubleQuoted ?? singleQuoted ?? '').replaceAll(
        '&quot;',
        '"',
      );
    }
  }

  const boolAttrMatch = attrString.match(
    /(?:^|\s)shorts(?:\s*=\s*\{\s*(true|false)\s*\})?(?=\s|$)/,
  );
  if (boolAttrMatch) {
    props.shorts = boolAttrMatch[1] ? boolAttrMatch[1] === 'true' : true;
  }

  if (!props.url && !props.id) return null;
  return props;
}

function MdxBlockIslandView({ node, updateAttributes, deleteNode }) {
  const ytProps = parseYouTubeEmbedTag(node.attrs.raw);

  if (!ytProps) {
    return (
      <NodeViewWrapper
        as="div"
        className="mdx-island-block"
        contentEditable={false}
        title={node.attrs.raw}
      >
        {getIslandLabel(node.attrs.raw)}
      </NodeViewWrapper>
    );
  }

  const handleEdit = () => {
    const nextUrl = window.prompt(
      'Enter a YouTube URL (video or Shorts)',
      ytProps.url || ytProps.id || '',
    );
    if (nextUrl === null || !nextUrl.trim()) return;

    const { videoId } = parseYouTubeInput(nextUrl);
    if (!videoId) {
      window.alert('Enter a valid YouTube video or Shorts URL.');
      return;
    }

    const nextTitle = window.prompt(
      'Optional video title (leave blank for default)',
      ytProps.title || '',
    );
    if (nextTitle === null) return;

    const nextRaw = buildYouTubeEmbedTag({
      url: nextUrl.trim(),
      title: nextTitle.trim(),
    });
    updateMdxIslandSource(node.attrs.placeholder, nextRaw);
    updateAttributes({ raw: nextRaw });
  };

  return (
    <NodeViewWrapper
      as="div"
      className="mdx-youtube-block"
      contentEditable={false}
    >
      <div className="mdx-youtube-header">
        <span className="mdx-youtube-meta">
          YouTube: {ytProps.title || ytProps.url || ytProps.id}
        </span>
        <div className="mdx-youtube-actions">
          <button type="button" onClick={handleEdit}>
            Edit
          </button>
          <button type="button" onClick={deleteNode}>
            Remove
          </button>
        </div>
      </div>
      <YouTubeEmbed {...ytProps} />
    </NodeViewWrapper>
  );
}

function getIslandLabel(raw) {
  if (/^---(?:\r?\n|$)/.test(raw)) return 'Front matter';
  if (/^\s*:{2,}/.test(raw)) return 'Docusaurus directive';

  const tag = raw.match(/<\/?([\w.:-]+)/);
  const imported = raw.match(/\b(?:import|export)\b/);
  if (tag) return `<${tag[1]}>`;
  if (imported) return 'MDX import/export';
  return 'MDX expression';
}

function MdxIslandView({ node }) {
  return (
    <NodeViewWrapper
      as="span"
      className="mdx-island"
      contentEditable={false}
      title={node.attrs.raw}
    >
      {getIslandLabel(node.attrs.raw)}
    </NodeViewWrapper>
  );
}

const inlineTokenPattern = /^MDXINLINE_[A-Za-z0-9]+_\d+_END/;
const blockTokenPattern = /^MDXBLOCK_[A-Za-z0-9]+_\d+_END/;

export const MdxIsland = Node.create({
  name: 'mdxIsland',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      raw: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-raw') || '',
        renderHTML: (attrs) => ({ 'data-raw': attrs.raw || '' }),
      },
      placeholder: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-placeholder') || '',
        renderHTML: (attrs) => ({ 'data-placeholder': attrs.placeholder || '' }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-mdx-island]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, { 'data-mdx-island': '' }),
      getIslandLabel(HTMLAttributes.raw || ''),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MdxIslandView);
  },

  parseMarkdown(token) {
    const placeholder = token.raw ? token.raw.trim() : '';
    return {
      type: this.name,
      attrs: {
        raw: getMdxIslandSource(placeholder) || placeholder,
        placeholder,
      },
    };
  },

  renderMarkdown(node) {
    return node?.attrs?.placeholder || '';
  },

  markdownTokenizer: {
    name: 'mdxIsland',
    level: 'inline',
    start(src) {
      return src.indexOf('MDXINLINE_');
    },
    tokenize(src) {
      const match = inlineTokenPattern.exec(src);
      if (!match) return undefined;
      return { type: 'mdxIsland', raw: match[0] };
    },
  },
});

export const MdxBlockIsland = Node.create({
  name: 'mdxBlockIsland',
  group: 'block',
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      raw: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-raw') || '',
        renderHTML: (attrs) => ({ 'data-raw': attrs.raw || '' }),
      },
      placeholder: {
        default: '',
        parseHTML: (element) => element.getAttribute('data-placeholder') || '',
        renderHTML: (attrs) => ({ 'data-placeholder': attrs.placeholder || '' }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-mdx-island-block]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-mdx-island-block': '' }),
      getIslandLabel(HTMLAttributes.raw || ''),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MdxBlockIslandView);
  },

  parseMarkdown(token) {
    const placeholder = token.raw ? token.raw.trim() : '';
    return {
      type: this.name,
      attrs: {
        raw: getMdxIslandSource(placeholder) || placeholder,
        placeholder,
      },
    };
  },

  renderMarkdown(node) {
    return node?.attrs?.placeholder || '';
  },

  markdownTokenizer: {
    name: 'mdxBlockIsland',
    level: 'block',
    start(src) {
      return src.indexOf('MDXBLOCK_');
    },
    tokenize(src) {
      const match = blockTokenPattern.exec(src);
      if (!match) return undefined;
      return { type: 'mdxBlockIsland', raw: match[0] };
    },
  },
});
