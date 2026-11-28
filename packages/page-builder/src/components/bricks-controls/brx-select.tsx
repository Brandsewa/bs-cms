import { useEffect, useId, useRef, useState } from 'react';

export interface BrxSelectOption {
  value: string;
  label: string;
}

export interface BrxSelectProps {
  value: string;
  options: readonly BrxSelectOption[];
  onChange: (value: string) => void;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

/**
 * Zero-dependency accessible select control for the Bricks inspector.
 * Replaces native `<select>`/`<option>` elements per repo ESLint policy
 * while keeping `@bs/page-builder` free of `@bs/ui` runtime weight.
 */
export function BrxSelect({
  value,
  options,
  onChange,
  className = 'brx-select',
  disabled = false,
  ariaLabel,
}: BrxSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const current = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div ref={rootRef} className="brx-select-wrap">
      <button
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        disabled={disabled}
        className={`${className} brx-select-trigger`}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const idx = options.findIndex((o) => o.value === value);
            const delta = e.key === 'ArrowDown' ? 1 : -1;
            const nextIdx = (idx + delta + options.length) % options.length;
            const nextOpt = options[nextIdx];
            if (nextOpt) onChange(nextOpt.value);
          }
        }}
      >
        <span className="brx-select-trigger__label">{current?.label ?? value}</span>
        <svg className="brx-select-trigger__chevron" viewBox="0 0 20 20" fill="currentColor" width="12" height="12" aria-hidden="true">
          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </button>
      {open && (
        <ul id={listboxId} role="listbox" className="brx-select-menu">
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li
                key={opt.value}
                role="option"
                aria-selected={selected}
                className={`brx-select-option ${selected ? 'active' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span className="brx-select-option__label">{opt.label}</span>
                {selected && (
                  <svg className="brx-select-option__check" viewBox="0 0 20 20" fill="currentColor" width="12" height="12" aria-hidden="true">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
