import { describe, expect, it } from 'vitest';
import { formatFileSize } from './file-size';

describe('formatFileSize', () => {
  it('shows bytes for files under 1 KB instead of "0 KB"', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(312)).toBe('312 B');
  });
  it('uses KB/MB with sensible precision', () => {
    expect(formatFileSize(1024)).toBe('1 KB');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(250 * 1024)).toBe('250 KB');
    expect(formatFileSize(3.4 * 1024 * 1024)).toBe('3.4 MB');
  });
  it('returns an empty string for missing or invalid sizes', () => {
    expect(formatFileSize(undefined)).toBe('');
    expect(formatFileSize(null)).toBe('');
    expect(formatFileSize(Number.NaN)).toBe('');
  });
});
