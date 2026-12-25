import React, { useEffect, useState } from 'react';
import Heading from '@docusaurus/theme-classic/lib/theme/Heading';
import ReactMarkdown from 'react-markdown';

const changeTypes = [
  {
    name: 'breaking-changes',
    color: '#e01d5a',
    label: 'Breaking Changes',
    className: 'deprecated',
  },
  {
    name: 'new_api',
    color: '#1264a3',
    label: 'New API',
    className: 'newAPI',
  },
  {
    name: 'features',
    color: '#00e0a5',
    label: 'Features',
  },
  {
    name: 'fixes',
    color: '#e0ac12',
    label: 'Fixed Issues',
  },
  {
    name: 'dep_api',
    color: '#e01d5a',
    label: 'Deprecated API',
    className: 'deprecated',
  },
  {
    name: 'perf',
    color: '#5555aa',
    label: 'Performance',
  },
  {
    name: 'enhancements',
    color: '#8e8ee5',
    label: 'Enhancements',
  },
];

function toPascalTag(tagName) {
  return tagName
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

function convertHtmlTagsInTextToReactTags(text) {
  const input = String(text || '');
  let out = '';
  let pos = 0;

  while (pos < input.length) {
    const start = input.indexOf('<', pos);
    if (start === -1) {
      out += input.slice(pos);
      break;
    }
    const end = input.indexOf('>', start + 1);
    if (end === -1) {
      out += input.slice(pos);
      break;
    }

    out += input.slice(pos, start);
    const inner = input.slice(start + 1, end).trim();
    const isClosing = inner.startsWith('/');
    const isSelfClosing = !isClosing && inner.endsWith('/');
    const core = inner
      .slice(isClosing ? 1 : 0, isSelfClosing ? inner.length - 1 : inner.length)
      .trim();
    let nameEnd = 0;
    while (
      nameEnd < core.length &&
      /[a-z0-9-]/.test(core[nameEnd]) &&
      (nameEnd > 0 || /[a-z]/.test(core[0]))
    ) {
      nameEnd += 1;
    }

    if (nameEnd === 0) {
      out += input.slice(start, end + 1);
    } else {
      const reactTagName = toPascalTag(core.slice(0, nameEnd));
      const attributes = core.slice(nameEnd);
      out += `<${isClosing ? '/' : ''}${reactTagName}${attributes}${
        isSelfClosing ? ' /' : ''
      }>`;
    }
    pos = end + 1;
  }

  return out;
}

export default function ReleaseNotesGenerator({ noteKey, tagType }) {
  const [releaseNotes, setReleaseNotes] = useState([]);

  useEffect(() => {
    fetch(`/release-notes/${noteKey}.json`)
      .then((response) => response.json())
      .then((result) => setReleaseNotes(result))
      .catch(() => undefined);
  }, [noteKey]);

  return (
    <div className="notesContainer">
      {releaseNotes.map((m) => {
        return (
          <>
            {m.version && (
              <Heading as="h2" id={m.version}>
                v{m.version}
              </Heading>
            )}
            <p className="text-sm">
              Released on{' '}
              <time>
                {new Date(m.createdAt * 1000).toLocaleDateString('en-US', {
                  day: 'numeric',
                  year: 'numeric',
                  month: 'long',
                })}
              </time>
            </p>
            <table className="releaseNotes">
              {changeTypes.map((c) => {
                return m[c.name]?.length > 0 ? (
                  <tr className={c.className ?? ''}>
                    <td
                      className="type"
                      style={{
                        borderColor: c.color,
                      }}
                    >
                      {c.label}
                    </td>
                    <td className="sublist">
                      {m[c.name]?.map((f) => (
                        <tr>
                          <td>
                            {(tagType === 'react'
                              ? convertHtmlTagsInTextToReactTags(f)
                              : f
                            )
                              .split('\n')
                              .map((i, key) => {
                                return (
                                  <ReactMarkdown
                                    className="changeline"
                                    key={key}
                                  >
                                    {i}
                                  </ReactMarkdown>
                                );
                              })}
                          </td>
                        </tr>
                      ))}
                    </td>
                  </tr>
                ) : null;
              })}
            </table>
          </>
        );
      })}
    </div>
  );
}
