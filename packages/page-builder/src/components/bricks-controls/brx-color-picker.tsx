import { useThemePalette } from './theme-palette-context.js';

export interface BrxColorPickerProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  allowClear?: boolean;
  compact?: boolean;
  defaultSwatchHex?: string;
}

function toPickerHex(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

/**
 * Shared color picker with native swatch input, text/hex entry, optional clear,
 * and direct one-click selection from the global theme color palette.
 */
export function BrxColorPicker({
  value = '',
  onChange,
  placeholder = 'Theme color',
  ariaLabel = 'Color',
  disabled = false,
  allowClear = true,
  compact = false,
  defaultSwatchHex = '#1e3d2b',
}: BrxColorPickerProps) {
  const palette = useThemePalette();
  const swatchHex = toPickerHex(value, defaultSwatchHex);
  const normalizedValue = value.trim().toLowerCase();

  return (
    <div className={`brx-color-field${compact ? ' is-compact' : ''}`}>
      <div className="brx-color-row">
        <input
          type="color"
          className="brx-color-picker"
          aria-label={`${ariaLabel} picker`}
          value={swatchHex}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          type="text"
          className="brx-input brx-color-input"
          aria-label={`${ariaLabel} value`}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        />
        {allowClear && value ? (
          <button
            type="button"
            className="brx-tag-pill"
            disabled={disabled}
            title="Clear color"
            onClick={() => onChange('')}
          >
            Clear
          </button>
        ) : null}
      </div>
      {palette.length > 0 ? (
        <div
          className="brx-palette-dots"
          role="group"
          aria-label={`${ariaLabel} theme palette`}
        >
          {palette.map((swatch) => {
            const isActive = normalizedValue !== '' && normalizedValue === swatch.value.toLowerCase();
            return (
              <button
                key={`${swatch.label}-${swatch.value}`}
                type="button"
                disabled={disabled}
                className={`brx-palette-dot${isActive ? ' is-active' : ''}`}
                style={{ backgroundColor: swatch.value }}
                title={`${swatch.label}: ${swatch.value}`}
                aria-label={`Use theme color ${swatch.label} (${swatch.value})`}
                aria-pressed={isActive}
                onClick={() => onChange(swatch.value)}
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
