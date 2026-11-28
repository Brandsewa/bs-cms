/** Validate media URLs (allow http(s), relative paths, and raster data:image URIs). */
export function isSafeMediaUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.replace(/[\x00-\x20]+/g, '').toLowerCase();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../')
  ) {
    return true;
  }
  return /^data:image\/(png|jpe?g|gif|webp|avif);base64,/.test(trimmed);
}

/** Validate navigation/anchor URLs (allow http(s), mailto, tel, hash, and relative paths). */
export function isSafeLinkUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.replace(/[\x00-\x20]+/g, '').toLowerCase();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../')
  );
}
