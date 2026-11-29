export function cleanOptionalField(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  return !trimmed || trimmed.toLowerCase() === 'x' ? '' : trimmed;
}

function encodeGoogleMapsQueryHash(url: string): string {
  const qIdx = url.indexOf('?');
  if (qIdx === -1) return url;
  if (
    !/^https?:\/\/(?:maps\.google\.|www\.google\.[^/]+\/maps|google\.[^/]+\/maps)/i.test(
      url
    )
  ) {
    return url;
  }
  return `${url.slice(0, qIdx + 1)}${url.slice(qIdx + 1).replace(/#/g, '%23')}`;
}

function parseValidHttpUrl(candidate: string, requireDotInHost: boolean): string {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (!parsed.hostname) return '';
    if (
      requireDotInHost &&
      (!parsed.hostname.includes('.') ||
        parsed.hostname.startsWith('.') ||
        parsed.hostname.endsWith('.'))
    ) {
      return '';
    }
    return candidate;
  } catch {
    return '';
  }
}

export function ensureExternalUrl(url: string): string {
  if (!url) return '';
  const cleaned = url.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'x') return '';

  if (/^(mailto|tel|sms):/i.test(cleaned)) {
    const colonIdx = cleaned.indexOf(':');
    const scheme = cleaned.slice(0, colonIdx).toLowerCase();
    const rest = cleaned.slice(colonIdx + 1).trim();
    const target = rest.split('?')[0];
    if (!target || /[<>"'`\s]/.test(target)) return '';
    return `${scheme}:${rest}`;
  }

  if (/^https?:\/\//i.test(cleaned)) {
    return parseValidHttpUrl(encodeGoogleMapsQueryHash(cleaned), false);
  }

  if (cleaned.startsWith('//')) {
    if (cleaned.startsWith('///')) return '';
    return parseValidHttpUrl(encodeGoogleMapsQueryHash(`https:${cleaned}`), true);
  }

  if (/^[a-zA-Z][a-zA-Z0-9+-]*:/.test(cleaned)) {
    return '';
  }

  return parseValidHttpUrl(encodeGoogleMapsQueryHash(`https://${cleaned}`), true);
}