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

// Some Google Maps link formats open the Maps app home screen on Android
// instead of the place (legacy maps.google.com/?q= and /maps/place/.../data=
// links). Normalize every Maps URL to the official Maps URL format, which
// deep-links to the pin. Already-official search URLs and maps.app.goo.gl
// shortlinks pass through unchanged, as do all non-Maps links.
function normalizeGoogleMapsUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'maps.app.goo.gl') return url;
  const isLegacyMapsHost = /^(?:www\.)?maps\.google\.[a-z.]+$/.test(host);
  const isGoogleMapsPath =
    /^(?:www\.)?google\.[a-z.]+$/.test(host) &&
    (parsed.pathname === '/maps' || parsed.pathname.startsWith('/maps/'));
  if (!isLegacyMapsHost && !isGoogleMapsPath) return url;

  const search = (query: string) =>
    `https://www.google.com/maps/search/?api=1&query=${query}`;

  // Already official: /maps/search/?api=1&query=...
  if (
    parsed.pathname.startsWith('/maps/search') &&
    parsed.searchParams.get('api') === '1' &&
    parsed.searchParams.get('query')
  ) {
    return url;
  }

  // Place links: prefer the pin coordinates (!3d<lat>!4d<lng>), then the
  // viewport center (@<lat>,<lng>), then the place name.
  const placeMatch = parsed.pathname.match(/^\/maps\/place\/([^/]+)/);
  if (placeMatch) {
    const pin = url.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if (pin) return search(`${pin[1]},${pin[2]}`);
    const center = parsed.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (center) return search(`${center[1]},${center[2]}`);
    let name = placeMatch[1].replace(/\+/g, ' ');
    try {
      name = decodeURIComponent(name);
    } catch {
      // keep raw name
    }
    if (name) return search(encodeURIComponent(name).replace(/%20/g, '+'));
    return url;
  }

  // Any other Maps URL carrying q= or query= (incl. legacy maps.google.com):
  // lift it into the official format, preserving its encoding.
  const qIdx = url.indexOf('?');
  if (qIdx !== -1) {
    const params = url.slice(qIdx + 1).split('#')[0].split('&');
    const qParam = params.find((param) => /^(?:q|query)=/i.test(param));
    if (qParam) {
      const query = qParam.slice(qParam.indexOf('=') + 1);
      if (query) {
        const rest = isLegacyMapsHost
          ? params.filter((param) => param !== qParam && param !== '')
          : [];
        const suffix = rest.length > 0 ? `&${rest.join('&')}` : '';
        return `${search(query)}${suffix}`;
      }
    }
  }
  return url;
}

function normalizeExternalHttpUrl(url: string): string {
  return normalizeGoogleMapsUrl(encodeGoogleMapsQueryHash(url));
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