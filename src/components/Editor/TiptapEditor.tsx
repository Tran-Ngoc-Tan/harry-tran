import React, { useCallback } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from '@tiptap/extension-table';

type TiptapEditorProps = {
  initialContent?: string;
  onChange?: (html: string) => void;
};

type ToolbarButtonProps = {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
};

function ToolbarButton({
  label,
  active,
  disabled = false,
  onClick,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`rounded border px-2.5 py-1.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${
        active
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800'
      }`}
    >
      {label}
    </button>
  );
}

const editorStyles = `
  .tiptap-editor-content {
    min-height: 16rem;
    padding: 1rem;
    color: var(--ifm-font-color-base, #1f2937);
    outline: none;
    line-height: 1.65;
  }
  .tiptap-editor-content > * + * {
    margin-top: 0.8em;
  }
  .tiptap-editor-content h1,
  .tiptap-editor-content h2,
  .tiptap-editor-content h3 {
    margin-top: 1.25em;
    margin-bottom: 0.5em;
    font-weight: 700;
    line-height: 1.25;
  }
  .tiptap-editor-content h1 { font-size: 1.8rem; }
  .tiptap-editor-content h2 { font-size: 1.5rem; }
  .tiptap-editor-content h3 { font-size: 1.25rem; }
  .tiptap-editor-content ul,
  .tiptap-editor-content ol {
    padding-left: 1.5rem;
  }
  .tiptap-editor-content ul { list-style: disc; }
  .tiptap-editor-content ol { list-style: decimal; }
  .tiptap-editor-content li + li { margin-top: 0.25rem; }
  .tiptap-editor-content blockquote {
    margin-left: 0;
    padding-left: 1rem;
    border-left: 3px solid var(--ifm-color-primary, #2160fd);
    color: var(--ifm-color-emphasis-700, #4b5563);
  }
  .tiptap-editor-content pre {
    overflow-x: auto;
    padding: 0.9rem 1rem;
    border-radius: 0.375rem;
    background: var(--ifm-code-background, #f3f4f6);
    font-family: var(--ifm-font-family-monospace, monospace);
  }
  .tiptap-editor-content code {
    font-family: var(--ifm-font-family-monospace, monospace);
  }
  .tiptap-editor-content a {
    color: var(--ifm-color-primary, #2160fd);
    text-decoration: underline;
  }
  .tiptap-editor-content img {
    display: block;
    max-width: 100%;
    height: auto;
  }
  .tiptap-editor-content table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    overflow: hidden;
  }
  .tiptap-editor-content th,
  .tiptap-editor-content td {
    position: relative;
    min-width: 6rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--ifm-color-emphasis-300, #d1d5db);
    text-align: left;
    vertical-align: top;
  }
  .tiptap-editor-content th {
    background: var(--ifm-color-emphasis-100, #f3f4f6);
    font-weight: 600;
  }
  .tiptap-editor-content p.is-editor-empty:first-child::before {
    float: left;
    height: 0;
    color: var(--ifm-color-emphasis-600, #6b7280);
    content: attr(data-placeholder);
    pointer-events: none;
  }
  .tiptap-editor-content p { margin-bottom: 0; }
  .tiptap-editor-content .selectedCell::after {
    position: absolute;
    inset: 0;
    background: var(--ifm-color-primary-lightest, #dbeafe);
    content: "";
    opacity: 0.35;
    pointer-events: none;
  }
`;

export default function TiptapEditor({
  initialContent = '',
  onChange,
}: TiptapEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        link: false,
        underline: false,
      }),
      Underline,
      Link.configure({
        autolink: true,
        linkOnPaste: true,
        openOnClick: false,
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
        },
      }),
      Image.configure({
        allowBase64: false,
        HTMLAttributes: { class: 'max-w-full h-auto' },
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
        alignments: ['left', 'center', 'right'],
      }),
      Placeholder.configure({
        placeholder: 'Write something amazing...',
      }),
      Table.configure({
        resizable: true,
        HTMLAttributes: { class: 'editor-table' },
      }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: initialContent,
    onUpdate: ({ editor: currentEditor }) => {
      onChange?.(currentEditor.getHTML());
    },
    editorProps: {
      attributes: {
        class: 'tiptap-editor-content',
        role: 'textbox',
        'aria-label': 'Rich text editor',
        'aria-multiline': 'true',
      },
    },
  });

  const addLink = useCallback(() => {
    if (!editor) return;

    const previousUrl = editor.getAttributes('link').href as
      | string
      | undefined;
    const input = window.prompt('Enter a link URL', previousUrl || 'https://');
    if (input === null) return;

    const url = input.trim();
    if (!url) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }

    editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({ href: url })
      .run();
  }, [editor]);

  const addImage = useCallback(() => {
    if (!editor) return;

    const src = window.prompt('Enter an image URL');
    if (!src?.trim()) return;

    const alt = window.prompt('Describe the image for accessibility', '') ?? '';
    editor.chain().focus().setImage({ src: src.trim(), alt }).run();
  }, [editor]);

  if (!editor) {
    return (
      <div
        className="min-h-64 rounded border border-gray-300 p-4 text-sm text-gray-600"
        role="status"
      >
        Loading editor…
      </div>
    );
  }

  const disabled = !editor.isEditable;

  return (
    <section
      className="w-full overflow-hidden rounded border border-gray-300 bg-white dark:border-gray-700 dark:bg-gray-950"
      aria-label="Rich text editor"
    >
      <div
        className="flex flex-wrap gap-2 border-b border-gray-300 bg-gray-50 p-2 dark:border-gray-700 dark:bg-gray-900"
        role="toolbar"
        aria-label="Text formatting"
      >
        <ToolbarButton
          label="Paragraph"
          active={editor.isActive('paragraph')}
          disabled={disabled}
          onClick={() => editor.chain().focus().setParagraph().run()}
        />
        <ToolbarButton
          label="Heading 2"
          active={editor.isActive('heading', { level: 2 })}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        />
        <ToolbarButton
          label="Heading 3"
          active={editor.isActive('heading', { level: 3 })}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        />
        <ToolbarButton
          label="Bold"
          active={editor.isActive('bold')}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBold().run()}
        />
        <ToolbarButton
          label="Italic"
          active={editor.isActive('italic')}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        />
        <ToolbarButton
          label="Underline"
          active={editor.isActive('underline')}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        />
        <ToolbarButton
          label="Bullet list"
          active={editor.isActive('bulletList')}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        />
        <ToolbarButton
          label="Numbered list"
          active={editor.isActive('orderedList')}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        />
        <ToolbarButton
          label="Blockquote"
          active={editor.isActive('blockquote')}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        />
        <ToolbarButton
          label="Code block"
          active={editor.isActive('codeBlock')}
          disabled={disabled}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        />
        <ToolbarButton
          label="Align left"
          active={editor.isActive({ textAlign: 'left' })}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
        />
        <ToolbarButton
          label="Align center"
          active={editor.isActive({ textAlign: 'center' })}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
        />
        <ToolbarButton
          label="Align right"
          active={editor.isActive({ textAlign: 'right' })}
          disabled={disabled}
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
        />
        <ToolbarButton
          label="Add link"
          active={editor.isActive('link')}
          disabled={disabled}
          onClick={addLink}
        />
        <ToolbarButton
          label="Add image"
          disabled={disabled}
          onClick={addImage}
        />
        <ToolbarButton
          label="Insert table"
          disabled={disabled}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
        />
        <ToolbarButton
          label="Undo"
          disabled={!editor.can().undo()}
          onClick={() => editor.chain().focus().undo().run()}
        />
        <ToolbarButton
          label="Redo"
          disabled={!editor.can().redo()}
          onClick={() => editor.chain().focus().redo().run()}
        />
      </div>

      <EditorContent editor={editor} />
      <style>{editorStyles}</style>
    </section>
  );
}
