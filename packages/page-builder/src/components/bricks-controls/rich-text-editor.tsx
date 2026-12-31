import { useEffect, useRef, useState } from 'react';
import { Bold, Code2, CornerDownLeft, Heading2, Heading3, Italic, List, ListOrdered, Pilcrow } from 'lucide-react';
import { sanitizeRichTextHtml } from '../../sanitize.js';

export interface RichTextEditorProps {
  value?: string;
  onChange: (html: string) => void;
  readOnly?: boolean;
  placeholder?: string;
  ariaLabel?: string;
}

function toEditorHtml(raw: string): string {
  if (!raw) return '';
  if (/<[a-z][\s\S]*>/i.test(raw)) {
    return sanitizeRichTextHtml(raw);
  }
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br>');
}

/**
 * Lightweight, dependency-free rich-text editor for page builder widgets
 * (headings, bold, italic, unordered/ordered lists, line breaks, and HTML mode).
 */
export function RichTextEditor({
  value = '',
  onChange,
  readOnly = false,
  placeholder = 'Write formatted content…',
  ariaLabel = 'Rich text content',
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [sourceMode, setSourceMode] = useState(false);
  const lastEmittedRef = useRef<string>(value);

  useEffect(() => {
    if (sourceMode) return;
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current) {
      el.innerHTML = toEditorHtml(value);
      lastEmittedRef.current = value;
    }
  }, [value, sourceMode]);

  // Initial mount content
  useEffect(() => {
    if (sourceMode) return;
    const el = editorRef.current;
    if (!el) return;
    el.innerHTML = toEditorHtml(value);
    lastEmittedRef.current = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceMode]);

  const emitHtml = (rawHtml: string) => {
    const clean = sanitizeRichTextHtml(rawHtml);
    lastEmittedRef.current = clean;
    onChange(clean);
  };

  const exec = (cmd: string, arg?: string) => {
    if (readOnly || sourceMode) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    if (typeof document.execCommand === 'function') {
      document.execCommand(cmd, false, arg);
    }
    emitHtml(el.innerHTML);
  };

  return (
    <div className="brx-rte">
      <div className="brx-rte__toolbar" role="toolbar" aria-label="Formatting options">
        <button
          type="button"
          className="brx-rte__btn"
          title="Paragraph"
          aria-label="Paragraph"
          disabled={readOnly || sourceMode}
          onMouseDown={(e) => {
            e.preventDefault();
            exec('formatBlock', 'p');
          }}
        >
          <Pilcrow size={13} />
        </button>
        <button
          type="button"
          className="brx-rte__btn"
          title="Heading 2"
          aria-label="Heading 2"
          disabled={readOnly || sourceMode}
          onMouseDown={(e) => {
            e.preventDefault();
            exec('formatBlock', 'h2');
          }}
        >
          <Heading2 size={13} />
        </button>
        <button
          type="button"
          className="brx-rte__btn"
          title="Heading 3"
          aria-label="Heading 3"
          disabled={readOnly || sourceMode}
          onMouseDown={(e) => {
            e.preventDefault();
            exec('formatBlock', 'h3');
          }}
        >
          <Heading3 size={13} />
        </button>
        <span className="brx-rte__sep" aria-hidden="true" />
        <button
          type="button"
          className="brx-rte__btn"
          title="Bold"
          aria-label="Bold"
          disabled={readOnly || sourceMode}
          onMouseDown={(e) => {
            e.preventDefault();
            exec('bold');
          }}
        >
          <Bold size={13} />
        </button>
        <button
          type="button"
          className="brx-rte__btn"
          title="Italic"
          aria-label="Italic"
          disabled={readOnly || sourceMode}
          onMouseDown={(e) => {
            e.preventDefault();
            exec('italic');
          }}
        >
          <Italic size={13} />
        </button>
        <span className="brx-rte__sep" aria-hidden="true" />
        <button
          type="button"
          className="brx-rte__btn"
          title="Bullet list"
          aria-label="Bullet list"
          disabled={readOnly || sourceMode}
          onMouseDown={(e) => {
            e.preventDefault();
            exec('insertUnorderedList');
          }}
        >
          <List size={13} />
        </button>
        <button
          type="button"
          className="brx-rte__btn"
          title="Numbered list"
          aria-label="Numbered list"
          disabled={readOnly || sourceMode}
          onMouseDown={(e) => {
            e.preventDefault();
            exec('insertOrderedList');
          }}
        >
          <ListOrdered size={13} />
        </button>
        <button
          type="button"
          className="brx-rte__btn"
          title="Line break"
          aria-label="Insert line break"
          disabled={readOnly || sourceMode}
          onMouseDown={(e) => {
            e.preventDefault();
            exec('insertLineBreak');
          }}
        >
          <CornerDownLeft size={13} />
        </button>
        <span className="brx-rte__spacer" />
        <button
          type="button"
          className={`brx-rte__btn${sourceMode ? ' is-active' : ''}`}
          title={sourceMode ? 'Switch to visual editor' : 'Edit HTML source'}
          aria-label={sourceMode ? 'Visual editor' : 'HTML source'}
          aria-pressed={sourceMode}
          onClick={() => setSourceMode((v) => !v)}
        >
          <Code2 size={13} />
        </button>
      </div>

      {sourceMode ? (
        <textarea
          className="brx-textarea brx-rte__source"
          aria-label={`${ariaLabel} HTML`}
          rows={5}
          readOnly={readOnly}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            lastEmittedRef.current = e.target.value;
            onChange(e.target.value);
          }}
        />
      ) : (
        <div
          ref={editorRef}
          className="brx-rte__surface"
          role="textbox"
          aria-multiline="true"
          aria-label={ariaLabel}
          contentEditable={!readOnly}
          suppressContentEditableWarning
          data-placeholder={placeholder}
          onInput={(e) => emitHtml(e.currentTarget.innerHTML)}
          onBlur={(e) => emitHtml(e.currentTarget.innerHTML)}
        />
      )}
    </div>
  );
}
