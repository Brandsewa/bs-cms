import { useState } from 'react';
import { LucideIcon } from '../lucide-icon.js';
import { IconPickerModal } from './icon-picker-modal.js';

export interface IconPickerProps {
  value?: string;
  onChange: (value: string) => void;
  label?: string;
  readOnly?: boolean;
}

export function IconPicker({
  value = '',
  onChange,
  label = 'Select Icon',
  readOnly = false,
}: IconPickerProps) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="brx-icon-picker-field">
      <div className="brx-control-header">
        <label className="brx-label">{label}</label>
        {value && (
          <button
            type="button"
            className="brx-tag-pill"
            disabled={readOnly}
            onClick={() => onChange('')}
            title="Clear icon"
          >
            Clear
          </button>
        )}
      </div>

      <div className="brx-icon-picker-display">
        <button
          type="button"
          className="brx-icon-picker-btn"
          disabled={readOnly}
          onClick={() => setModalOpen(true)}
          title={value ? `Change icon (${value})` : 'Choose an icon'}
        >
          <div className="brx-icon-picker-preview">
            {value ? (
              <LucideIcon name={value} size={20} />
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" opacity="0.4">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 8v8M8 12h8" />
              </svg>
            )}
          </div>
          <div className="brx-icon-picker-info">
            <span className="brx-icon-picker-name">
              {value || 'Choose an icon...'}
            </span>
            <span className="brx-icon-picker-hint">
              {value ? 'Click to change' : 'Browse 1,800+ Lucide icons'}
            </span>
          </div>
          <span className="brx-icon-picker-action-arrow">›</span>
        </button>
      </div>

      <IconPickerModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        currentIcon={value}
        onSelect={(newIcon) => onChange(newIcon)}
      />
    </div>
  );
}
