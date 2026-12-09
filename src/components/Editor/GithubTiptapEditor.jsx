import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import Heading from '@tiptap/extension-heading';
import Paragraph from '@tiptap/extension-paragraph';
import Underline from '@tiptap/extension-underline';
import LinkExtension from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from '@tiptap/extension-table';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';

import { parseYouTubeInput } from '../YouTubeEmbed';
import {
  MdxBlockIsland,
  MdxIsland,
  buildYouTubeEmbedTag,
} from './MdxIslandExtension';
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  TOKEN_STORAGE_KEY,
  decodeBase64Utf8,
  describeGitHubError,
  encodeBase64Utf8,
} from './githubEditorConfig';
import {
  getMdxIslandSource,
  protectMdxSource,
  registerMdxIsland,
  restoreMdxSource,
} from './mdxSerialization';
import styles from './GithubTiptapEditor.module.css';

function escapeHtmlText(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeHtmlAttribute(value) {
  return escapeHtmlText(value).replaceAll('"', '&quot;');
}

function renderInlineHtml(node) {
  if (node.type === 'text') {
    return (node.marks || []).reduce((content, mark) => {
      switch (mark.type) {
        case 'bold':
          return `<strong>${content}</strong>`;
        case 'code':
          return `<code>${content}</code>`;
        case 'italic':
          return `<em>${content}</em>`;
        case 'link': {
          const attributes = [
            ['href', mark.attrs?.href],
            ['title', mark.attrs?.title],
            ['target', mark.attrs?.target],
            ['rel', mark.attrs?.rel],
          ]
            .filter(([, value]) => value != null && value !== '')
            .map(([name, value]) => `${name}="${escapeHtmlAttribute(value)}"`)
            .join(' ');
          return `<a ${attributes}>${content}</a>`;
        }
        case 'strike':
          return `<s>${content}</s>`;
        case 'underline':
          return `<u>${content}</u>`;
        default:
          return content;
      }
    }, escapeHtmlText(node.text));
  }

  if (node.type === 'mdxIsland') return node.attrs?.placeholder || '';
  if (node.type === 'hardBreak') return '<br />';
  if (node.type === 'image') {
    const attributes = [
      ['src', node.attrs?.src],
      ['alt', node.attrs?.alt],
      ['title', node.attrs?.title],
    ]
      .filter(([, value]) => value != null)
      .map(([name, value]) => `${name}="${escapeHtmlAttribute(value)}"`)
      .join(' ');
    return `<img ${attributes} />`;
  }

  return (node.content || []).map(renderInlineHtml).join('');
}

function renderAlignedBlock(node, tagName, isMdx) {
  const alignment = node.attrs?.textAlign;
  if (!['center', 'right'].includes(alignment)) return null;
  const style = isMdx
    ? `style={{ textAlign: '${alignment}' }}`
    : `style="text-align: ${alignment};"`;

  return `<${tagName} ${style}>${(node.content || [])
    .map(renderInlineHtml)
    .join('')}</${tagName}>`;
}

const AlignedParagraph = Paragraph.extend({
  addOptions() {
    return { ...this.parent?.(), mdx: false };
  },
  renderMarkdown(node, helpers, context) {
    return (
      renderAlignedBlock(node, 'p', this.options.mdx) ??
      this.parent?.(node, helpers, context) ??
      ''
    );
  },
});

const AlignedHeading = Heading.extend({
  addOptions() {
    return { ...this.parent?.(), mdx: false };
  },
  renderMarkdown(node, helpers, context) {
    return (
      renderAlignedBlock(
        node,
        `h${node.attrs?.level || 1}`,
        this.options.mdx,
      ) ??
      this.parent?.(node, helpers, context) ??
      ''
    );
  },
});

function isLoopbackHost(hostname) {
  return (
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
  );
}

function collectMdxIslands(node, islands = []) {
  if (node.type === 'mdxIsland' || node.type === 'mdxBlockIsland') {
    const placeholder = node.attrs?.placeholder;
    const raw = node.attrs?.raw || getMdxIslandSource(placeholder) || '';
    if (placeholder) {
      islands.push({ placeholder, raw });
    }
  }
  for (const child of node.content || []) collectMdxIslands(child, islands);
  return islands;
}

function preserveLineEndings(content, reference) {
  const newline = reference.match(/\r\n|\n|\r/)?.[0] || '\n';
  return content.replace(/\r\n|\r|\n/g, newline);
}

function normalizeEditorUrl(value, allowContactLinks = false) {
  const trimmed = value.trim();
  if (!trimmed) return '';

  const withProtocol =
    /^[\w.-]+\.[a-z]{2,}(?::\d+)?(?:\/|$)/i.test(trimmed) &&
    !trimmed.startsWith('.')
      ? `https://${trimmed}`
      : trimmed;

  let url;
  try {
    url = new URL(withProtocol, window.location.origin);
  } catch {
    throw new Error('Enter a valid URL.');
  }

  const allowedProtocols = allowContactLinks
    ? ['http:', 'https:', 'mailto:', 'tel:']
    : ['http:', 'https:'];
  if (!allowedProtocols.includes(url.protocol)) {
    throw new Error('Only http(s) URLs are allowed for this item.');
  }

  return withProtocol;
}

function ToolbarButton({ label, children, active, disabled, onClick }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={typeof active === 'boolean' ? active : undefined}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children || label}
    </button>
  );
}

async function localApi(path, options) {
  const response = await fetch(path, {
    cache: 'no-store',
    ...options,
    headers: {
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
      ...options?.headers,
    },
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(
      result.error || `Local editor request failed (${response.status}).`,
    );
  }
  return result;
}

export default function GithubTiptapEditor({ filePath, title, onClose }) {
  const [token, setToken] = useState('');
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isReady, setIsReady] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [sha, setSha] = useState('');
  const [localBranch, setLocalBranch] = useState('');
  const [source, setSource] = useState('');
  const [mode, setMode] = useState('visual');
  const [isDirty, setIsDirty] = useState(false);
  const [busy, setBusy] = useState('');
  const [lastSavedTime, setLastSavedTime] = useState('');
  const [notice, setNotice] = useState(null);
  const savedSourceRef = useRef('');
  const visualChangedRef = useRef(false);
  const editorFocusedRef = useRef(false);
  const loadedPathRef = useRef('');
  const isMdx = /\.mdx$/i.test(filePath);
  const sourceLabel = isMdx ? 'MDX source' : 'Markdown source';
  const isSaving = busy === 'save';
  const isPushing = busy === 'push';
  const isLocalEnvironment =
    typeof window !== 'undefined' && isLoopbackHost(window.location.hostname);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        link: false,
        paragraph: false,
        underline: false,
      }),
      AlignedParagraph.configure({ mdx: isMdx }),
      AlignedHeading.configure({ levels: [1, 2, 3, 4, 5, 6], mdx: isMdx }),
      Underline,
      LinkExtension.configure({
        autolink: true,
        linkOnPaste: true,
        openOnClick: false,
        defaultProtocol: 'https',
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      }),
      Image.configure({ allowBase64: false }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
        alignments: ['left', 'center', 'right'],
      }),
      Placeholder.configure({
        placeholder: 'Write something amazing...',
      }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      MdxIsland,
      MdxBlockIsland,
      Markdown,
    ],
    content: '',
    contentType: 'markdown',
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: styles.proseMirror,
        'aria-label': `Visual editor for ${filePath}`,
        'aria-multiline': 'true',
      },
    },
    onFocus: () => {
      editorFocusedRef.current = true;
    },
    onBlur: () => {
      editorFocusedRef.current = false;
    },
    onUpdate: ({ editor: currentEditor }) => {
      const markdown = currentEditor.getMarkdown();
      const rawSource = preserveLineEndings(
        restoreMdxSource(markdown, collectMdxIslands(currentEditor.getJSON())),
        savedSourceRef.current,
      );
      visualChangedRef.current = true;
      setSource(rawSource);
      setIsDirty(rawSource !== savedSourceRef.current);
    },
  });
  const editorSettingsUrl = useBaseUrl('/editor-settings');
  const toolbarState = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) => {
      if (!currentEditor) return null;

      return {
        isParagraph: currentEditor.isActive('paragraph'),
        headingLevel: [1, 2, 3, 4, 5, 6].find((level) =>
          currentEditor.isActive('heading', { level }),
        ),
        isBold: currentEditor.isActive('bold'),
        isItalic: currentEditor.isActive('italic'),
        isUnderline: currentEditor.isActive('underline'),
        isStrike: currentEditor.isActive('strike'),
        isCode: currentEditor.isActive('code'),
        isBulletList: currentEditor.isActive('bulletList'),
        isOrderedList: currentEditor.isActive('orderedList'),
        isBlockquote: currentEditor.isActive('blockquote'),
        isCodeBlock: currentEditor.isActive('codeBlock'),
        isLink: currentEditor.isActive('link'),
        isAlignLeft: currentEditor.isActive({ textAlign: 'left' }),
        isAlignCenter: currentEditor.isActive({ textAlign: 'center' }),
        isAlignRight: currentEditor.isActive({ textAlign: 'right' }),
        inTable: currentEditor.isActive('table'),
        canUndo: currentEditor.can().undo(),
        canRedo: currentEditor.can().redo(),
        canAddRow: currentEditor.can().addRowAfter(),
        canAddColumn: currentEditor.can().addColumnAfter(),
        canDeleteTable: currentEditor.can().deleteTable(),
        canMergeCells: currentEditor.can().mergeCells(),
        canSplitCell: currentEditor.can().splitCell(),
      };
    },
  });

  const loadContent = useCallback(
    (content, fileSha = '') => {
      const markdown = isMdx ? protectMdxSource(content).markdown : content;
      editor?.commands.setContent(markdown, {
        contentType: 'markdown',
        emitUpdate: false,
      });
      savedSourceRef.current = content;
      visualChangedRef.current = false;
      setSource(content);
      setSha(fileSha);
      setIsDirty(false);
      setLoaded(true);
    },
    [editor, isMdx],
  );

  useEffect(() => {
    try {
      setToken(window.localStorage.getItem(TOKEN_STORAGE_KEY) || '');
      const savedSettings = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (savedSettings) {
        const parsedSettings = JSON.parse(savedSettings);
        setSettings({
          owner: parsedSettings.owner || DEFAULT_SETTINGS.owner,
          repo: parsedSettings.repo || DEFAULT_SETTINGS.repo,
          branch: parsedSettings.branch || DEFAULT_SETTINGS.branch,
        });
      }
    } catch (error) {
      setNotice({
        type: 'error',
        message: `Could not read the editor settings: ${describeGitHubError(error)}`,
      });
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    if (!isReady || !editor || !isLocalEnvironment) return;
    if (loadedPathRef.current === filePath) return;
    loadedPathRef.current = filePath;
    setBusy('load');
    setNotice(null);

    localApi(`/api/doc-local?filePath=${encodeURIComponent(filePath)}`)
      .then(({ content, branch }) => {
        if (typeof content !== 'string') {
          throw new Error('The local API returned invalid document content.');
        }
        loadContent(content);
        setLocalBranch(typeof branch === 'string' ? branch : '');
        setNotice({
          type: 'success',
          message: `Loaded ${filePath} from the local file.`,
        });
      })
      .catch((error) => {
        loadedPathRef.current = '';
        setNotice({
          type: 'error',
          message: `Could not load the local file: ${describeGitHubError(error)}`,
        });
      })
      .finally(() => setBusy(''));
  }, [editor, filePath, isLocalEnvironment, isReady, loadContent]);

  useEffect(() => {
    editor?.setEditable(loaded && !busy);
  }, [busy, editor, loaded]);

  const handleFetch = async () => {
    if (!token) {
      setNotice({
        type: 'error',
        message:
          'Add a GitHub token on the Editor settings page before loading.',
      });
      return;
    }
    if (
      isDirty &&
      !window.confirm(
        'Discard your unsaved changes and reload this page from GitHub?',
      )
    ) {
      return;
    }

    setBusy('fetch');
    setNotice(null);
    try {
      const { Octokit } = await import('@octokit/rest');
      const octokit = new Octokit({ auth: token });
      const response = await octokit.rest.repos.getContent({
        owner: settings.owner,
        repo: settings.repo,
        path: filePath,
        ref: settings.branch,
      });
      const file = response.data;
      if (Array.isArray(file) || file.type !== 'file') {
        throw new Error('GitHub did not return a file for this page.');
      }
      if (file.encoding !== 'base64' || typeof file.content !== 'string') {
        throw new Error(
          'GitHub did not return Base64 file content. The Contents API supports files up to 1 MB.',
        );
      }

      loadContent(decodeBase64Utf8(file.content), file.sha);
      setNotice({
        type: 'success',
        message: `Loaded ${filePath} from ${settings.owner}/${settings.repo} (${settings.branch}).`,
      });
    } catch (error) {
      setSha('');
      setNotice({
        type: 'error',
        message: `Could not load this page from GitHub: ${describeGitHubError(error)}`,
      });
    } finally {
      setBusy('');
    }
  };

  const getCurrentSource = () => {
    if (mode === 'source' || !editor) return source;
    return preserveLineEndings(
      restoreMdxSource(
        editor.getMarkdown(),
        collectMdxIslands(editor.getJSON()),
      ),
      savedSourceRef.current,
    );
  };

  const handleModeChange = (nextMode) => {
    if (nextMode === mode || !editor) return;
    if (nextMode === 'visual') {
      try {
        const markdown = isMdx ? protectMdxSource(source).markdown : source;
        editor.commands.setContent(markdown, {
          contentType: 'markdown',
          emitUpdate: false,
        });
        visualChangedRef.current = false;
      } catch (error) {
        setNotice({
          type: 'error',
          message: `Could not open visual mode: ${describeGitHubError(error)}`,
        });
        return;
      }
    } else {
      const markdown = visualChangedRef.current ? getCurrentSource() : source;
      setSource(markdown);
      setIsDirty(markdown !== savedSourceRef.current);
    }
    setMode(nextMode);
  };

  const handleSetLink = () => {
    if (!editor) return;

    const hadLink = editor.isActive('link');
    const currentUrl = editor.getAttributes('link').href || '';
    const input = window.prompt('Enter a link URL', currentUrl || 'https://');
    if (input === null) return;

    if (!input.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    try {
      const href = normalizeEditorUrl(input, true);
      if (hadLink || !editor.state.selection.empty) {
        editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
        return;
      }

      const label = window.prompt('Text to display for this link', href);
      if (label === null || !label.trim()) return;
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: label.trim(),
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run();
    } catch (error) {
      setNotice({
        type: 'error',
        message: `Could not add the link: ${describeGitHubError(error)}`,
      });
    }
  };

  const handleInsertImage = () => {
    if (!editor) return;

    const input = window.prompt('Enter an image URL');
    if (input === null || !input.trim()) return;

    try {
      const src = normalizeEditorUrl(input);
      const alt = window.prompt('Describe the image for accessibility', '');
      if (alt === null) return;
      editor.chain().focus().setImage({ src, alt: alt.trim() }).run();
    } catch (error) {
      setNotice({
        type: 'error',
        message: `Could not add the image: ${describeGitHubError(error)}`,
      });
    }
  };

  const handleInsertYouTube = () => {
    if (!editor || !isMdx) return;

    const input = window.prompt('Enter a YouTube URL (video or Shorts)', '');
    if (input === null || !input.trim()) return;

    const { videoId } = parseYouTubeInput(input);
    if (!videoId) {
      setNotice({
        type: 'error',
        message: 'Enter a valid YouTube video or Shorts URL.',
      });
      return;
    }

    const titleInput = window.prompt(
      'Optional video title (leave blank for default)',
      '',
    );
    if (titleInput === null) return;

    const raw = buildYouTubeEmbedTag({
      url: input.trim(),
      title: titleInput.trim(),
    });
    const { placeholder } = registerMdxIsland(raw, 'block');
    editor
      .chain()
      .focus()
      .insertContent({
        type: 'mdxBlockIsland',
        attrs: { raw, placeholder },
      })
      .run();
  };

  const handleSaveLocal = async () => {
    if (!isLocalEnvironment || !loaded || !isDirty) return;
    setBusy('save');
    setNotice(null);
    try {
      const content = getCurrentSource();
      if (/(?:MDXBLOCK|MDXINLINE)_[A-Za-z0-9]+_\d+_END/.test(content)) {
        throw new Error(
          'Cannot save: document contains un-restored MDX placeholder tokens.',
        );
      }
      await localApi('/api/doc-local', {
        method: 'POST',
        body: JSON.stringify({ filePath, content }),
      });
      savedSourceRef.current = content;
      visualChangedRef.current = false;
      setSource(content);
      setIsDirty(false);
      const savedAt = new Date();
      setLastSavedTime(savedAt.toLocaleTimeString());
      setNotice({
        type: 'success',
        message: `Saved to local file at ${savedAt.toLocaleTimeString()}.`,
      });
    } catch (error) {
      setNotice({
        type: 'error',
        message: `Could not save the local file: ${describeGitHubError(error)}`,
      });
    } finally {
      setBusy('');
    }
  };

  const handleCommit = async () => {
    if (!loaded || !editor) return;
    const commitMessage = window.prompt(`Commit message for ${filePath}:`);
    if (commitMessage === null) return;
    if (!commitMessage.trim()) {
      setNotice({ type: 'error', message: 'A commit message is required.' });
      return;
    }

    setBusy(isLocalEnvironment ? (isDirty ? 'save' : 'push') : 'commit');
    setNotice(null);
    try {
      const content = getCurrentSource();
      if (/(?:MDXBLOCK|MDXINLINE)_[A-Za-z0-9]+_\d+_END/.test(content)) {
        throw new Error(
          'Cannot save: document contains un-restored MDX placeholder tokens.',
        );
      }
      if (isLocalEnvironment) {
        if (isDirty) {
          await localApi('/api/doc-local', {
            method: 'POST',
            body: JSON.stringify({ filePath, content }),
          });
          savedSourceRef.current = content;
          visualChangedRef.current = false;
          setSource(content);
          setIsDirty(false);
          setLastSavedTime(new Date().toLocaleTimeString());
        }

        setBusy('push');
        await localApi('/api/doc-git-push', {
          method: 'POST',
          body: JSON.stringify({
            filePath,
            branch: localBranch,
            message: commitMessage.trim(),
          }),
        });
        setNotice({
          type: 'success',
          message: `Committed and pushed ${filePath} to ${localBranch}.`,
        });
        return;
      }

      if (!token || !sha) {
        throw new Error('Load this page from GitHub before committing it.');
      }
      const { Octokit } = await import('@octokit/rest');
      const octokit = new Octokit({ auth: token });
      const response = await octokit.rest.repos.createOrUpdateFileContents({
        owner: settings.owner,
        repo: settings.repo,
        path: filePath,
        branch: settings.branch,
        message: commitMessage.trim(),
        content: encodeBase64Utf8(content),
        sha,
      });
      setSha(response.data.content?.sha || sha);
      savedSourceRef.current = content;
      visualChangedRef.current = false;
      setSource(content);
      setIsDirty(false);
      setNotice({
        type: 'success',
        message: `Committed ${filePath} to ${settings.branch}.`,
      });
    } catch (error) {
      setNotice({
        type: 'error',
        message: `Could not commit this page: ${describeGitHubError(error)}`,
      });
    } finally {
      setBusy('');
    }
  };

  const confirmClose = () => {
    if (
      !isDirty ||
      window.confirm('Close the editor and discard your unsaved changes?')
    ) {
      onClose();
    }
  };

  return (
    <section className={styles.editorPanel} aria-label={`Edit ${title}`}>
      <header className={styles.editorHeader}>
        <div>
          <h2>Edit {title}</h2>
          <p className={styles.filePath}>{filePath}</p>
        </div>
        <div className={styles.headerActions}>
          <Link className={styles.settingsLink} to={editorSettingsUrl}>
            Editor settings
          </Link>
          <button
            className={styles.closeButton}
            type="button"
            onClick={confirmClose}
            aria-label="Close page editor"
          >
            Close
          </button>
        </div>
      </header>

      {isLocalEnvironment ? (
        <p className={styles.setupMessage} role="status">
          Editing the local file on branch{' '}
          <strong>{localBranch || 'unavailable'}</strong>. Git push uses this
          checkout’s configured credentials and only stages this document.
        </p>
      ) : (
        !token &&
        isReady && (
          <p className={styles.setupMessage} role="status">
            GitHub editing requires a token. Add it on the{' '}
            <Link to={editorSettingsUrl}>Editor settings</Link> page.
          </p>
        )
      )}

      <div className={styles.editorActions}>
        <div
          className={styles.modeTabs}
          role="tablist"
          aria-label="Editor mode"
        >
          <button
            className={mode === 'visual' ? styles.activeTab : ''}
            id="visual-tab"
            role="tab"
            aria-selected={mode === 'visual'}
            type="button"
            onClick={() => handleModeChange('visual')}
            disabled={!loaded || !editor || Boolean(busy)}
          >
            Visual
          </button>
          <button
            className={mode === 'source' ? styles.activeTab : ''}
            id="source-tab"
            role="tab"
            aria-selected={mode === 'source'}
            type="button"
            onClick={() => handleModeChange('source')}
            disabled={!loaded || Boolean(busy)}
          >
            {sourceLabel}
          </button>
        </div>
        <div className={styles.primaryActions}>
          {!isLocalEnvironment && (
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={handleFetch}
              disabled={!isReady || Boolean(busy)}
            >
              {busy === 'fetch'
                ? 'Loading…'
                : sha
                  ? 'Reload from GitHub'
                  : 'Load from GitHub'}
            </button>
          )}
          {isLocalEnvironment && (
            <button
              className={styles.secondaryButton}
              type="button"
              onClick={handleSaveLocal}
              disabled={!loaded || !isDirty || Boolean(busy)}
            >
              {isSaving ? 'Saving…' : 'Save to Local'}
            </button>
          )}
          <button
            className={styles.primaryButton}
            type="button"
            onClick={handleCommit}
            disabled={
              !loaded ||
              (isLocalEnvironment && !localBranch) ||
              (!isLocalEnvironment && (!sha || !isDirty)) ||
              Boolean(busy)
            }
          >
            {isPushing
              ? 'Committing & pushing…'
              : busy === 'commit'
                ? 'Committing…'
                : 'Commit & Push'}
          </button>
        </div>
      </div>

      {isMdx && (
        <p className={styles.sourceWarning}>
          JSX, imports, expressions, and front matter are kept as protected
          components in visual mode. Use {sourceLabel} mode to edit that syntax
          directly.
        </p>
      )}

      {mode === 'source' ? (
        <textarea
          className={styles.sourceEditor}
          aria-label={`${sourceLabel} for ${filePath}`}
          value={source}
          onChange={(event) => {
            setSource(event.target.value);
            setIsDirty(
              preserveLineEndings(
                event.target.value,
                savedSourceRef.current,
              ) !== savedSourceRef.current,
            );
          }}
          disabled={!loaded || Boolean(busy)}
          placeholder={
            isLocalEnvironment
              ? 'Loading the local file…'
              : 'Load this page from GitHub to edit its source.'
          }
          spellCheck={false}
          wrap="off"
        />
      ) : (
        <>
          <div
            className={styles.toolbar}
            role="toolbar"
            aria-label="Text formatting and insertion"
          >
            <div
              className={styles.toolbarGroup}
              role="group"
              aria-label="Blocks"
            >
              <ToolbarButton
                label="Paragraph"
                active={toolbarState?.isParagraph}
                disabled={!loaded || Boolean(busy)}
                onClick={() => editor?.chain().focus().setParagraph().run()}
              />
              {[1, 2, 3, 4, 5, 6].map((level) => (
                <ToolbarButton
                  key={level}
                  label={`Heading ${level}`}
                  active={toolbarState?.headingLevel === level}
                  disabled={!loaded || Boolean(busy)}
                  onClick={() =>
                    editor?.chain().focus().toggleHeading({ level }).run()
                  }
                >
                  H{level}
                </ToolbarButton>
              ))}
            </div>
            <div
              className={styles.toolbarGroup}
              role="group"
              aria-label="Inline formatting"
            >
              <ToolbarButton
                label="Bold"
                active={toolbarState?.isBold}
                disabled={!loaded || Boolean(busy)}
                onClick={() => editor?.chain().focus().toggleBold().run()}
              >
                <strong>B</strong>
              </ToolbarButton>
              <ToolbarButton
                label="Italic"
                active={toolbarState?.isItalic}
                disabled={!loaded || Boolean(busy)}
                onClick={() => editor?.chain().focus().toggleItalic().run()}
              >
                <em>I</em>
              </ToolbarButton>
              <ToolbarButton
                label="Underline"
                active={toolbarState?.isUnderline}
                disabled={!loaded || Boolean(busy)}
                onClick={() => editor?.chain().focus().toggleUnderline().run()}
              >
                <u>U</u>
              </ToolbarButton>
              <ToolbarButton
                label="Strikethrough"
                active={toolbarState?.isStrike}
                disabled={!loaded || Boolean(busy)}
                onClick={() => editor?.chain().focus().toggleStrike().run()}
              >
                <s>S</s>
              </ToolbarButton>
              <ToolbarButton
                label="Inline code"
                active={toolbarState?.isCode}
                disabled={!loaded || Boolean(busy)}
                onClick={() => editor?.chain().focus().toggleCode().run()}
              >
                {'</>'}
              </ToolbarButton>
              <ToolbarButton
                label="Clear formatting"
                disabled={!loaded || Boolean(busy)}
                onClick={() =>
                  editor?.chain().focus().unsetAllMarks().clearNodes().run()
                }
              />
            </div>
            <div
              className={styles.toolbarGroup}
              role="group"
              aria-label="Blocks"
            >
              <ToolbarButton
                label="Bulleted list"
                active={toolbarState?.isBulletList}
                disabled={!loaded || Boolean(busy)}
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
              >
                Bullets
              </ToolbarButton>
              <ToolbarButton
                label="Numbered list"
                active={toolbarState?.isOrderedList}
                disabled={!loaded || Boolean(busy)}
                onClick={() =>
                  editor?.chain().focus().toggleOrderedList().run()
                }
              >
                Numbered
              </ToolbarButton>
              <ToolbarButton
                label="Blockquote"
                active={toolbarState?.isBlockquote}
                disabled={!loaded || Boolean(busy)}
                onClick={() => editor?.chain().focus().toggleBlockquote().run()}
              >
                Quote
              </ToolbarButton>
              <ToolbarButton
                label="Code block"
                active={toolbarState?.isCodeBlock}
                disabled={!loaded || Boolean(busy)}
                onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
              >
                Code
              </ToolbarButton>
              <ToolbarButton
                label="Insert horizontal rule"
                disabled={!loaded || Boolean(busy)}
                onClick={() =>
                  editor?.chain().focus().setHorizontalRule().run()
                }
              >
                Rule
              </ToolbarButton>
              <ToolbarButton
                label="Insert line break"
                disabled={!loaded || Boolean(busy)}
                onClick={() => editor?.chain().focus().setHardBreak().run()}
              >
                Break
              </ToolbarButton>
            </div>
            <div
              className={styles.toolbarGroup}
              role="group"
              aria-label="Text alignment"
            >
              <ToolbarButton
                label="Align left"
                active={toolbarState?.isAlignLeft}
                disabled={!loaded || Boolean(busy)}
                onClick={() =>
                  editor?.chain().focus().setTextAlign('left').run()
                }
              >
                Left
              </ToolbarButton>
              <ToolbarButton
                label="Align center"
                active={toolbarState?.isAlignCenter}
                disabled={!loaded || Boolean(busy)}
                onClick={() =>
                  editor?.chain().focus().setTextAlign('center').run()
                }
              >
                Center
              </ToolbarButton>
              <ToolbarButton
                label="Align right"
                active={toolbarState?.isAlignRight}
                disabled={!loaded || Boolean(busy)}
                onClick={() =>
                  editor?.chain().focus().setTextAlign('right').run()
                }
              >
                Right
              </ToolbarButton>
            </div>
            <div
              className={styles.toolbarGroup}
              role="group"
              aria-label="Insert content"
            >
              <ToolbarButton
                label="Add or edit link"
                active={toolbarState?.isLink}
                disabled={!loaded || Boolean(busy)}
                onClick={handleSetLink}
              >
                Link
              </ToolbarButton>
              <ToolbarButton
                label="Insert image"
                disabled={!loaded || Boolean(busy)}
                onClick={handleInsertImage}
              >
                Image
              </ToolbarButton>
              <ToolbarButton
                label={
                  isMdx
                    ? 'Insert YouTube video'
                    : 'YouTube embed is only available in MDX files'
                }
                disabled={!loaded || Boolean(busy) || !isMdx}
                onClick={handleInsertYouTube}
              >
                YouTube
              </ToolbarButton>
              <ToolbarButton
                label="Insert 3 by 3 table with header"
                disabled={!loaded || Boolean(busy)}
                onClick={() =>
                  editor
                    ?.chain()
                    .focus()
                    .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                    .run()
                }
              >
                Table
              </ToolbarButton>
            </div>
            <div
              className={styles.toolbarGroup}
              role="group"
              aria-label="Table editing"
            >
              <ToolbarButton
                label="Add table row"
                disabled={!loaded || Boolean(busy) || !toolbarState?.canAddRow}
                onClick={() => editor?.chain().focus().addRowAfter().run()}
              >
                + Row
              </ToolbarButton>
              <ToolbarButton
                label="Delete table row"
                disabled={!loaded || Boolean(busy) || !toolbarState?.inTable}
                onClick={() => editor?.chain().focus().deleteRow().run()}
              >
                − Row
              </ToolbarButton>
              <ToolbarButton
                label="Add table column"
                disabled={
                  !loaded || Boolean(busy) || !toolbarState?.canAddColumn
                }
                onClick={() => editor?.chain().focus().addColumnAfter().run()}
              >
                + Column
              </ToolbarButton>
              <ToolbarButton
                label="Delete table column"
                disabled={!loaded || Boolean(busy) || !toolbarState?.inTable}
                onClick={() => editor?.chain().focus().deleteColumn().run()}
              >
                − Column
              </ToolbarButton>
              <ToolbarButton
                label="Toggle table header row"
                disabled={!loaded || Boolean(busy) || !toolbarState?.inTable}
                onClick={() => editor?.chain().focus().toggleHeaderRow().run()}
              >
                Header row
              </ToolbarButton>
              <ToolbarButton
                label="Merge table cells"
                disabled={
                  !loaded || Boolean(busy) || !toolbarState?.canMergeCells
                }
                onClick={() => editor?.chain().focus().mergeCells().run()}
              >
                Merge
              </ToolbarButton>
              <ToolbarButton
                label="Split table cell"
                disabled={
                  !loaded || Boolean(busy) || !toolbarState?.canSplitCell
                }
                onClick={() => editor?.chain().focus().splitCell().run()}
              >
                Split
              </ToolbarButton>
              <ToolbarButton
                label="Delete table"
                disabled={
                  !loaded || Boolean(busy) || !toolbarState?.canDeleteTable
                }
                onClick={() => editor?.chain().focus().deleteTable().run()}
              >
                Delete table
              </ToolbarButton>
            </div>
            <div
              className={styles.toolbarGroup}
              role="group"
              aria-label="History"
            >
              <ToolbarButton
                label="Undo"
                disabled={!loaded || Boolean(busy) || !toolbarState?.canUndo}
                onClick={() => editor?.chain().focus().undo().run()}
              >
                Undo
              </ToolbarButton>
              <ToolbarButton
                label="Redo"
                disabled={!loaded || Boolean(busy) || !toolbarState?.canRedo}
                onClick={() => editor?.chain().focus().redo().run()}
              >
                Redo
              </ToolbarButton>
            </div>
          </div>
          <div className={styles.visualSurface}>
            {editor ? (
              <EditorContent editor={editor} />
            ) : (
              <p className={styles.placeholder}>
                {busy === 'load'
                  ? 'Loading the local document…'
                  : 'Preparing the visual editor…'}
              </p>
            )}
          </div>
        </>
      )}

      {lastSavedTime && (
        <p className={styles.savedTime} role="status">
          Saved to local file at {lastSavedTime}
        </p>
      )}

      {notice && (
        <div
          className={`${styles.notice} ${notice.type === 'error' ? styles.errorNotice : styles.successNotice}`}
          role={notice.type === 'error' ? 'alert' : 'status'}
          aria-live={notice.type === 'error' ? 'assertive' : 'polite'}
        >
          {notice.message}
        </div>
      )}
    </section>
  );
}
