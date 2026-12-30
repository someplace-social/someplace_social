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

// Legacy maps.google.com/?q= links open the Google Maps app home screen on
// Android instead of the place. Rewrite them to the official Maps URL format,
// which deep-links to the pin. Query encoding is preserved as-is.
function rewriteLegacyGoogleMapsUrl(url: string): string {
  const match = url.match(
    /^https?:\/\/(?:www\.)?maps\.google\.[^/?#]+(?:\/maps)?\/?\?([^#]*)$/i
  );
  if (!match) return url;
  const params = match[1].split('&');
  const qParam = params.find((param) => /^q=/i.test(param));
  if (!qParam) return url;
  const query = qParam.slice(2);
  if (!query) return url;
  const rest = params.filter((param) => param !== qParam && param !== '');
  const suffix = rest.length > 0 ? `&${rest.join('&')}` : '';
  return `https://www.google.com/maps/search/?api=1&query=${query}${suffix}`;
}

function normalizeExternalHttpUrl(url: string): string {
  return rewriteLegacyGoogleMapsUrl(encodeGoogleMapsQueryHash(url));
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
    return parseValidHttpUrl(normalizeExternalHttpUrl(cleaned), false);
  }

  if (cleaned.startsWith('//')) {
    if (cleaned.startsWith('///')) return '';
    return parseValidHttpUrl(normalizeExternalHttpUrl(`https:${cleaned}`), true);
  }

  if (/^[a-zA-Z][a-zA-Z0-9+-]*:/.test(cleaned)) {
    return '';
  }

  return parseValidHttpUrl(normalizeExternalHttpUrl(`https://${cleaned}`), true);
}