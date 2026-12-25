import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import BrowserOnly from '@docusaurus/BrowserOnly';
import { useColorMode } from '@docusaurus/theme-common';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import ReactMarkdown from 'react-markdown';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Layers,
  Moon,
  Search,
  Sun,
  X,
} from 'react-feather';
import { BLOG_POSTS, getBlogPostBySlug } from '../../data/blogPosts';

const PREFERRED_BLOG_TAGS = [
  'AI',
  'Software Development',
  'Course',
  'AI Agents',
  'Project Management',
  'Agile',
  'Personal Finance',
];

const markdownCache = new Map();

const BLOG_API_FALLBACK_ORIGIN = 'https://tranngoctan.io.vn';

function getBlogApiOrigin() {
  if (typeof window === 'undefined') {
    return '';
  }
  const host = window.location?.hostname || '';
  if (host.endsWith('.github.io')) {
    return BLOG_API_FALLBACK_ORIGIN;
  }
  return '';
}

function resolveAssetUrl(assetPath, baseUrl = '/') {
  if (!assetPath) {
    return '';
  }
  if (/^https?:\/\//i.test(assetPath) || assetPath.startsWith('//')) {
    return assetPath;
  }
  if (assetPath.startsWith('/api/')) {
    const apiOrigin = getBlogApiOrigin();
    if (apiOrigin) {
      return `${apiOrigin}${assetPath}`;
    }
  }
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  if (assetPath.startsWith(normalizedBase)) {
    return assetPath;
  }
  return `${normalizedBase}${assetPath.replace(/^\//, '')}`;
}

function stripMarkdownLinks(input) {
  let out = '';
  let idx = 0;
  while (idx < input.length) {
    const open = input.indexOf('[', idx);
    if (open === -1) {
      out += input.slice(idx);
      break;
    }
    const mid = input.indexOf('](', open + 1);
    if (mid === -1) {
      out += input.slice(idx);
      break;
    }
    const close = input.indexOf(')', mid + 2);
    if (close === -1) {
      out += input.slice(idx);
      break;
    }
    out += input.slice(idx, open) + input.slice(open + 1, mid);
    idx = close + 1;
  }
  return out;
}

function stripInlineMarkdown(text) {
  return stripMarkdownLinks(String(text || ''))
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~]/g, '')
    .trim();
}

function slugifyHeading(text) {
  const clean = stripInlineMarkdown(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return clean ? `blog-sec-${clean}` : 'blog-sec';
}

function parseHeadings(markdown) {
  if (!markdown) {
    return [];
  }
  const lines = markdown.split(/\r?\n/);
  const headings = [];
  let inFence = false;
  let fenceChar = '';

  for (const line of lines) {
    const trimmed = line.trim();
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      const markerChar = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = markerChar;
      } else if (markerChar === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      continue;
    }
    if (inFence) {
      continue;
    }
    const isH2 =
      line.startsWith('## ') || line.startsWith('##\t');
    if (isH2) {
      let rawText = line.slice(2).trim();
      let end = rawText.length;
      while (end > 0 && rawText[end - 1] === '#') end -= 1;
      if (end < rawText.length && end > 0 && /\s/.test(rawText[end - 1])) {
        rawText = rawText.slice(0, end).trimEnd();
      }
      const text = stripInlineMarkdown(rawText);
      if (text) {
        headings.push({
          depth: 2,
          text,
          id: slugifyHeading(text),
        });
      }
    }
  }
  return headings;
}

function parseTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = [];
  let current = '';
  let escaped = false;

  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function isTableSeparatorLine(line) {
  let trimmed = String(line || '').trim();
  if (!trimmed.includes('|')) return false;
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  const cells = trimmed.split('|');
  if (cells.length < 2) return false;
  return cells.every((cell) => /^:?-{2,}:?$/.test(cell.trim()));
}

function splitMarkdownWithTables(markdown) {
  if (!markdown) {
    return [];
  }
  const lines = markdown.split(/\r?\n/);
  const segments = [];
  let buffer = [];
  let inFence = false;
  let fenceChar = '';
  let i = 0;

  const flushMarkdown = () => {
    if (buffer.length > 0) {
      const content = buffer.join('\n').trim();
      if (content) {
        segments.push({ type: 'markdown', content });
      }
      buffer = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/);

    if (fenceMatch) {
      const markerChar = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = markerChar;
      } else if (markerChar === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      buffer.push(line);
      i += 1;
      continue;
    }

    if (
      !inFence &&
      i + 1 < lines.length &&
      line.includes('|') &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      flushMarkdown();
      const headers = parseTableRow(line);
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const rowCells = parseTableRow(lines[i]);
        if (rowCells.some((cell) => cell.length > 0)) {
          rows.push(rowCells);
        }
        i += 1;
      }
      segments.push({ type: 'table', headers, rows });
      continue;
    }

    buffer.push(line);
    i += 1;
  }

  flushMarkdown();
  return segments;
}

function extractNodeText(node) {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractNodeText).join('');
  }
  if (node && typeof node === 'object' && node.props) {
    return extractNodeText(node.props.children);
  }
  return '';
}

function DrawerThemeToggle() {
  const { colorMode, setColorMode } = useColorMode();
  const nextTheme = colorMode === 'dark' ? 'light' : 'dark';

  return (
    <button
      type="button"
      className="blog-drawer__icon-btn"
      aria-label={`Switch to ${nextTheme} mode`}
      title={`Switch to ${nextTheme} mode`}
      onClick={() => setColorMode(nextTheme)}
    >
      {colorMode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}

function CodeBlock({ children }) {
  const [copied, setCopied] = useState(false);

  const codeChild = React.Children.toArray(children).find(
    (child) => React.isValidElement(child) && child.type === 'code',
  );
  const className = codeChild?.props?.className || '';
  const langMatch = className.match(/language-([a-zA-Z0-9_-]+)/);
  const language = langMatch ? langMatch[1] : 'code';
  const rawCode = extractNodeText(codeChild ? codeChild.props.children : children).replace(/\n$/, '');

  const handleCopy = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(rawCode);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="blog-codeblock">
      <div className="blog-codeblock__header">
        <span className="blog-codeblock__lang">{language}</span>
        <button
          type="button"
          className="blog-codeblock__copy"
          onClick={handleCopy}
          aria-label="Copy code snippet"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="blog-codeblock__pre">{children}</pre>
    </div>
  );
}

const inlineCellComponents = {
  p: ({ children }) => <>{children}</>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
};

export default function BlogDrawer({
  isOpen,
  activeSlug,
  previewToken = '',
  onSelectPost,
  onBackToIndex,
  onClose,
}) {
  const { siteConfig } = useDocusaurusContext();
  const baseUrl = siteConfig?.baseUrl || '/';
  const avatarUrl = useBaseUrl('/img/brand/harry_avatar.jpg');
  const heroImageUrl = useBaseUrl('/img/blog/blog-hero-editorial.jpg');

  const scrollRef = useRef(null);
  const [dynamicPosts, setDynamicPosts] = useState([]);
  const [selectedTag, setSelectedTag] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [markdownText, setMarkdownText] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeHeadingId, setActiveHeadingId] = useState('');

  useEffect(() => {
    if (!isOpen || typeof fetch === 'undefined') {
      return undefined;
    }
    let cancelled = false;
    const apiBase = resolveAssetUrl('/api/blog/posts', baseUrl);
    const apiUrl = previewToken
      ? `${apiBase}?preview=${encodeURIComponent(previewToken)}`
      : apiBase;

    fetch(apiUrl)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!cancelled && payload?.ok && Array.isArray(payload.posts)) {
          setDynamicPosts(payload.posts);
        }
      })
      .catch(() => {
        // Static fallback only when API is unavailable (e.g., GitHub Pages mirror)
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, previewToken, baseUrl]);

  const allPosts = useMemo(() => {
    const merged = [];
    const seenSlugs = new Set();
    for (const post of dynamicPosts) {
      if (post?.slug && !seenSlugs.has(post.slug)) {
        seenSlugs.add(post.slug);
        merged.push(post);
      }
    }
    for (const post of BLOG_POSTS) {
      if (post?.slug && !seenSlugs.has(post.slug)) {
        seenSlugs.add(post.slug);
        merged.push(post);
      }
    }
    return merged;
  }, [dynamicPosts]);

  const activePost = useMemo(() => {
    if (!activeSlug) {
      return null;
    }
    return allPosts.find((item) => item.slug === activeSlug) || getBlogPostBySlug(activeSlug);
  }, [activeSlug, allPosts]);

  const activePostIndex = useMemo(() => {
    if (!activePost) {
      return -1;
    }
    return allPosts.findIndex((item) => item.slug === activePost.slug);
  }, [activePost, allPosts]);

  const previousPost = activePostIndex > 0 ? allPosts[activePostIndex - 1] : null;
  const nextPost =
    activePostIndex >= 0 && activePostIndex < allPosts.length - 1
      ? allPosts[activePostIndex + 1]
      : null;

  const { topTagFilters, totalUniqueTagsCount } = useMemo(() => {
    const preferredOrder = new Map(
      PREFERRED_BLOG_TAGS.map((tag, idx) => [tag.toLowerCase(), idx]),
    );
    const preferredLabels = new Map(
      PREFERRED_BLOG_TAGS.map((tag) => [tag.toLowerCase(), tag]),
    );
    const counts = new Map();

    for (const post of allPosts) {
      const seenInPost = new Set();
      for (const rawTag of post.tags || []) {
        const cleaned = String(rawTag || '').trim().replace(/^#+/, '');
        if (!cleaned) {
          continue;
        }
        const key = cleaned.toLowerCase();
        if (seenInPost.has(key)) {
          continue;
        }
        seenInPost.add(key);
        const existing = counts.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          counts.set(key, {
            id: key,
            tag: preferredLabels.get(key) || cleaned,
            label: preferredLabels.get(key) || cleaned,
            count: 1,
          });
        }
      }
    }

    const sortedTags = Array.from(counts.values()).sort((a, b) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      const orderA = preferredOrder.has(a.id) ? preferredOrder.get(a.id) : Number.MAX_SAFE_INTEGER;
      const orderB = preferredOrder.has(b.id) ? preferredOrder.get(b.id) : Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) {
        return orderA - orderB;
      }
      return a.label.localeCompare(b.label);
    });

    const topSeven = sortedTags.slice(0, 7).map((item) => ({
      ...item,
      displayLabel: `${item.label} (${item.count})`,
    }));

    return {
      totalUniqueTagsCount: sortedTags.length,
      topTagFilters: [
        {
          id: 'all',
          tag: null,
          label: 'All',
          count: allPosts.length,
          displayLabel: `All (${allPosts.length})`,
        },
        ...topSeven,
      ],
    };
  }, [allPosts]);

  const filteredPosts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allPosts.filter((post) => {
      if (selectedTag !== 'all') {
        const matchesTag = (post.tags || []).some(
          (t) => String(t || '').trim().replace(/^#+/, '').toLowerCase() === selectedTag,
        );
        if (!matchesTag) {
          return false;
        }
      }
      if (!query) {
        return true;
      }
      const haystack = [
        post.title,
        post.subtitle,
        post.excerpt,
        post.sourceName,
        post.sourceRepo,
        post.levelLabel,
        ...(post.tags || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [allPosts, selectedTag, searchQuery]);


  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') {
      return undefined;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    setScrollProgress(0);
    setActiveHeadingId('');
  }, [isOpen, activeSlug]);

  useEffect(() => {
    if (!isOpen || !activePost) {
      setMarkdownText('');
      setLoading(false);
      setLoadError('');
      return undefined;
    }

    const cacheKey = `${activePost.slug}:${activePost.isDraft ? previewToken : 'pub'}`;
    if (markdownCache.has(cacheKey)) {
      setMarkdownText(markdownCache.get(cacheKey));
      setLoading(false);
      setLoadError('');
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError('');
    setMarkdownText('');

    const rawFetchUrl = resolveAssetUrl(activePost.markdownPath, baseUrl);
    const fetchUrl =
      activePost.isDraft && previewToken
        ? `${rawFetchUrl}${rawFetchUrl.includes('?') ? '&' : '?'}preview=${encodeURIComponent(previewToken)}`
        : rawFetchUrl;
    fetch(fetchUrl)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.text();
      })
      .then((text) => {
        if (cancelled) {
          return;
        }
        markdownCache.set(cacheKey, text);
        setMarkdownText(text);
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }
        setLoadError(error?.message || 'Failed to load article content.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activePost, baseUrl, previewToken, reloadNonce]);

  const headings = useMemo(() => parseHeadings(markdownText), [markdownText]);
  const segments = useMemo(() => splitMarkdownWithTables(markdownText), [markdownText]);

  const handleDrawerScroll = () => {
    const el = scrollRef.current;
    if (!el || !activePost) {
      return;
    }
    const maxScroll = el.scrollHeight - el.clientHeight;
    const pct = maxScroll > 0 ? Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100)) : 0;
    setScrollProgress(pct);

    if (headings.length > 0) {
      let currentId = headings[0].id;
      const containerTop = el.getBoundingClientRect().top;
      for (const heading of headings) {
        const target = document.getElementById(heading.id);
        if (target) {
          const offset = target.getBoundingClientRect().top - containerTop;
          if (offset <= 140) {
            currentId = heading.id;
          } else {
            break;
          }
        }
      }
      setActiveHeadingId(currentId);
    }
  };

  const scrollToHeading = (id) => {
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveHeadingId(id);
    }
  };

  const scrollToTop = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const markdownComponents = useMemo(
    () => ({
      h2: ({ children }) => {
        const text = extractNodeText(children);
        const id = slugifyHeading(text);
        return <h2 id={id}>{children}</h2>;
      },
      h3: ({ children }) => {
        const text = extractNodeText(children);
        const id = slugifyHeading(text);
        return <h3 id={id}>{children}</h3>;
      },
      h4: ({ children }) => {
        const text = extractNodeText(children);
        const id = slugifyHeading(text);
        return <h4 id={id}>{children}</h4>;
      },
      p: ({ node, children }) => {
        const hasImageChild =
          node?.children?.length === 1 && node.children[0]?.tagName === 'img';
        if (hasImageChild) {
          return <>{children}</>;
        }
        return <p>{children}</p>;
      },
      img: ({ src, alt }) => {
        const resolvedSrc = resolveAssetUrl(src, baseUrl);
        const isSvg = /\.svg(\?|$)/i.test(resolvedSrc);
        return (
          <figure className="blog-figure">
            <img
              src={resolvedSrc}
              alt={alt || ''}
              loading="lazy"
              width={isSvg ? 1100 : undefined}
              height={isSvg ? 580 : undefined}
            />
            {alt && <figcaption>{alt}</figcaption>}
          </figure>
        );
      },
      pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
      a: ({ href, children }) => {
        if (href && href.startsWith('#blog/')) {
          const targetSlug = href.slice('#blog/'.length);
          return (
            <a
              href={href}
              onClick={(event) => {
                event.preventDefault();
                if (
                  allPosts.some((item) => item.slug === targetSlug) ||
                  getBlogPostBySlug(targetSlug)
                ) {
                  onSelectPost(targetSlug);
                }
              }}
            >
              {children}
            </a>
          );
        }
        if (href === '#blog') {
          return (
            <a
              href="#blog"
              onClick={(event) => {
                event.preventDefault();
                onBackToIndex();
              }}
            >
              {children}
            </a>
          );
        }
        return (
          <a href={href} target="_blank" rel="noreferrer">
            {children}
          </a>
        );
      },
    }),
    [allPosts, baseUrl, onBackToIndex, onSelectPost],
  );

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      ref={scrollRef}
      className="blog-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={activePost ? activePost.title : "Harry Tran's Personal Blog"}
      onScroll={handleDrawerScroll}
    >
      <div className="blog-drawer__shell">
        <header className="blog-drawer__topbar">
          <div className="blog-drawer__topbar-inner">
            <div className="blog-drawer__topbar-left">
              {activePost ? (
                <button
                  type="button"
                  className="blog-drawer__back-btn"
                  onClick={onBackToIndex}
                >
                  <ArrowLeft size={16} />
                  <span>All {allPosts.length} Guides</span>
                </button>
              ) : (
                <div className="blog-drawer__brand">
                  <div className="home-header__monogram">HT</div>
                  <div>
                    <span className="blog-drawer__brand-title">Harry Tran&apos;s Personal Blog</span>
                    <span className="blog-drawer__brand-sub">
                      {allPosts.length} Deep-Dive Technical Guides • {totalUniqueTagsCount} Topics
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="blog-drawer__topbar-right">
              {activePost && activePost.sourceUrl && (
                <a
                  href={activePost.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="blog-drawer__source-pill"
                >
                  <span>Official Source</span>
                  <ExternalLink size={14} />
                </a>
              )}
              <BrowserOnly>{() => <DrawerThemeToggle />}</BrowserOnly>
              <button
                type="button"
                className="blog-drawer__icon-btn blog-drawer__close-btn"
                aria-label="Close blog drawer"
                title="Close (Esc)"
                onClick={onClose}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {activePost && (
            <div className="blog-drawer__progress-track" aria-hidden="true">
              <div
                className="blog-drawer__progress-fill"
                style={{ width: `${scrollProgress}%` }}
              />
            </div>
          )}
        </header>

        {!activePost ? (
          <main className="blog-drawer__content">
            <section className="blog-index__hero">
              <div className="blog-index__hero-copy">
                <h1 className="blog-index__title">
                  Things I read, Things to learn
                  <br />
                  and Things I think about
                </h1>
                <div className="blog-index__disclaimer" role="note">
                  <AlertTriangle
                    size={18}
                    className="blog-index__disclaimer-icon"
                    aria-hidden="true"
                  />
                  <p>
                    <strong>Disclaimer:</strong> The articles below are AI-generated notes created
                    to capture ideas and summarize useful resources I find online. Because AI can
                    make errors, the content may not be fully accurate and does not necessarily
                    reflect my personal perspective. Please do not cite or use these notes for
                    further research.
                  </p>
                </div>
              </div>
              <div className="blog-index__hero-media">
                <img
                  src={heroImageUrl}
                  alt="Editorial illustration representing reading, learning, and reflection"
                  className="blog-index__hero-img"
                />
              </div>
            </section>

            <section className="blog-index__controls" aria-label="Filter blog guides">
              <div className="blog-index__pills" role="tablist" aria-label="Filter by top tags">
                {topTagFilters.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selectedTag === item.id}
                    className={`blog-index__pill ${
                      selectedTag === item.id ? 'is-active' : ''
                    }`}
                    onClick={() => setSelectedTag(item.id)}
                  >
                    {item.displayLabel}
                  </button>
                ))}
              </div>

              <div className="blog-index__search-wrap">
                <Search size={16} aria-hidden="true" />
                <input
                  id="blog-search-input"
                  name="blogSearch"
                  type="search"
                  className="blog-index__search"
                  placeholder="Search guides, repos, frameworks (e.g., MCP, RAG, AutoGen)..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  aria-label="Search blog guides"
                />
              </div>
            </section>

            {filteredPosts.length === 0 ? (
              <div className="blog-index__empty">
                <p>No guides matched your current filter.</p>
                <button
                  type="button"
                  className="blog-drawer__back-btn"
                  onClick={() => {
                    setSelectedTag('all');
                    setSearchQuery('');
                  }}
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="blog-drawer__grid">
                {filteredPosts.map((post) => {
                  const coverSrc = resolveAssetUrl(post.coverImage, baseUrl);
                  return (
                    <article
                      key={post.slug}
                      className="blog-card"
                      onClick={() => onSelectPost(post.slug)}
                    >
                      <div className="blog-card__media">
                        <img
                          src={coverSrc}
                          alt={post.title}
                          loading="lazy"
                          width={1408}
                          height={768}
                        />
                        <span className={`blog-card__level blog-card__level--${post.level}`}>
                          {post.levelShort}
                        </span>
                        <span className="blog-card__num">#{post.number}</span>
                      </div>

                      <div className="blog-card__body">
                        {post.sourceRepo && <div className="blog-card__repo">{post.sourceRepo}</div>}
                        <h2 className="blog-card__title">{post.title}</h2>
                        <p className="blog-card__excerpt">{post.excerpt}</p>

                        <div className="blog-card__tags">
                          {post.tags.slice(0, 3).map((tag) => (
                            <span key={tag} className="blog-card__tag">
                              {String(tag).replace(/^#+/, '')}
                            </span>
                          ))}
                        </div>

                        <div className="blog-card__footer">
                          <div className="blog-card__stats">
                            <span>
                              <FileText size={13} aria-hidden="true" />
                              {post.wordCount.toLocaleString()} words
                            </span>
                            <span>
                              <Clock size={13} aria-hidden="true" />
                              {post.readTime}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="blog-card__cta"
                            onClick={(event) => {
                              event.stopPropagation();
                              onSelectPost(post.slug);
                            }}
                          >
                            <span>Read</span>
                            <ArrowRight size={14} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>
        ) : (
          <main className="blog-drawer__content blog-reader">
            <div className="blog-reader__hero">
              <div className="blog-reader__breadcrumbs">
                <button type="button" onClick={onBackToIndex}>
                  Blog
                </button>
                <span>/</span>
                <span>{activePost.levelLabel}</span>
                <span>/</span>
                <span>Guide #{activePost.number}</span>
              </div>

              {activePost.isDraft && (
                <div className="blog-reader__draft-banner" role="status">
                  Draft Preview — Only visible via your private preview link. Tap Publish in Telegram to go live.
                </div>
              )}

              <div className="blog-reader__badges">
                <span className={`blog-card__level blog-card__level--${activePost.level}`}>
                  {activePost.levelLabel}
                </span>
                {activePost.sourceRepo &&
                  (activePost.sourceUrl ? (
                    <a
                      href={activePost.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="blog-reader__repo-badge"
                    >
                      <Layers size={13} aria-hidden="true" />
                      <span>{activePost.sourceRepo}</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="blog-reader__repo-badge">
                      <Layers size={13} aria-hidden="true" />
                      <span>{activePost.sourceRepo}</span>
                    </span>
                  ))}
              </div>

              <h1 className="blog-reader__title">{activePost.title}</h1>
              <p className="blog-reader__subtitle">{activePost.subtitle}</p>

              <div className="blog-reader__meta">
                <div className="blog-reader__author">
                  <img src={avatarUrl} alt="Tan (Harry) Tran" />
                  <div>
                    <strong>Tan (Harry) Tran</strong>
                    <span>Technical Project Manager &amp; Scrum Master</span>
                  </div>
                </div>
                <div className="blog-reader__meta-stats">
                  <span>{activePost.date}</span>
                  <span>•</span>
                  <span>
                    <BookOpen size={14} aria-hidden="true" />
                    {activePost.wordCount.toLocaleString()} words
                  </span>
                  <span>•</span>
                  <span>
                    <Clock size={14} aria-hidden="true" />
                    {activePost.readTime}
                  </span>
                </div>
              </div>

              <div className="blog-reader__cover">
                <img
                  src={resolveAssetUrl(activePost.coverImage, baseUrl)}
                  alt={activePost.title}
                  width={1408}
                  height={768}
                />
              </div>
            </div>

            {headings.length > 0 && (
              <details className="blog-reader__mobile-toc">
                <summary>Table of Contents ({headings.length} sections)</summary>
                <nav aria-label="Mobile table of contents">
                  {headings.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`blog-reader__toc-link ${
                        activeHeadingId === item.id ? 'is-active' : ''
                      }`}
                      onClick={(event) => {
                        event.currentTarget.blur();
                        scrollToHeading(item.id);
                      }}
                    >
                      {item.text}
                    </button>
                  ))}
                </nav>
              </details>
            )}

            <div className="blog-reader__layout">
              <aside className="blog-reader__toc" aria-label="Table of contents">
                <div className="blog-reader__toc-card">
                  <p className="blog-reader__toc-title">On this page</p>
                  <nav>
                    {headings.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`blog-reader__toc-link ${
                          activeHeadingId === item.id ? 'is-active' : ''
                        }`}
                        onClick={(event) => {
                        event.currentTarget.blur();
                        scrollToHeading(item.id);
                      }}
                      >
                        {item.text}
                      </button>
                    ))}
                  </nav>
                </div>
              </aside>

              <article className="blog-reader__prose">
                {loading && (
                  <div className="blog-reader__loading" aria-live="polite">
                    <div className="blog-skeleton blog-skeleton--lg" />
                    <div className="blog-skeleton blog-skeleton--md" />
                    <div className="blog-skeleton blog-skeleton--sm" />
                    <div className="blog-skeleton blog-skeleton--md" />
                  </div>
                )}

                {loadError && !loading && (
                  <div className="blog-reader__error">
                    <p>Could not load guide content ({loadError}).</p>
                    <button
                      type="button"
                      className="blog-drawer__back-btn"
                      onClick={() => setReloadNonce((n) => n + 1)}
                    >
                      Retry loading
                    </button>
                  </div>
                )}

                {!loading &&
                  !loadError &&
                  segments.map((segment, idx) =>
                    segment.type === 'table' ? (
                      <div key={`tbl-${idx}`} className="blog-table-wrap">
                        <table>
                          <thead>
                            <tr>
                              {segment.headers.map((header, hIdx) => (
                                <th key={`h-${hIdx}`}>
                                  <ReactMarkdown components={inlineCellComponents}>
                                    {header}
                                  </ReactMarkdown>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {segment.rows.map((row, rIdx) => (
                              <tr key={`r-${rIdx}`}>
                                {segment.headers.map((_, cIdx) => (
                                  <td key={`c-${cIdx}`}>
                                    <ReactMarkdown components={inlineCellComponents}>
                                      {row[cIdx] || ''}
                                    </ReactMarkdown>
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <ReactMarkdown key={`md-${idx}`} components={markdownComponents}>
                        {segment.content}
                      </ReactMarkdown>
                    ),
                  )}
              </article>
            </div>

            <footer className="blog-reader__footer-nav">
              <div className="blog-reader__pager">
                {previousPost ? (
                  <button
                    type="button"
                    className="blog-reader__pager-card"
                    onClick={() => onSelectPost(previousPost.slug)}
                  >
                    <span className="blog-reader__pager-dir">
                      <ArrowLeft size={14} /> Previous Guide
                    </span>
                    <strong>
                      #{previousPost.number} — {previousPost.sourceName || previousPost.title}
                    </strong>
                  </button>
                ) : (
                  <div />
                )}

                {nextPost ? (
                  <button
                    type="button"
                    className="blog-reader__pager-card is-next"
                    onClick={() => onSelectPost(nextPost.slug)}
                  >
                    <span className="blog-reader__pager-dir">
                      Next Guide <ArrowRight size={14} />
                    </span>
                    <strong>
                      #{nextPost.number} — {nextPost.sourceName || nextPost.title}
                    </strong>
                  </button>
                ) : (
                  <div />
                )}
              </div>

              <div className="blog-reader__bottom-actions">
                <button
                  type="button"
                  className="blog-drawer__back-btn"
                  onClick={onBackToIndex}
                >
                  <ArrowLeft size={15} />
                  <span>Back to All {allPosts.length} Guides</span>
                </button>
                <button
                  type="button"
                  className="blog-drawer__back-btn"
                  onClick={scrollToTop}
                >
                  <ArrowUp size={15} />
                  <span>Back to Top</span>
                </button>
              </div>
            </footer>
          </main>
        )}
      </div>
    </div>,
    document.body,
  );
}
