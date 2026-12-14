import type { CityPriceConfig } from '../lib/cities';

export function isFreePrice(price: string): boolean {
  if (!price) return true;
  const p = price.trim().toLowerCase();
  return p.startsWith('free') || p.startsWith('gratis') || p === '0' || p === '$0';
}

export function isFreeOrDonation(price: string): boolean {
  if (!price) return true;
  const p = price.trim().toLowerCase();
  return (
    isFreePrice(p) ||
    p.includes('donation') ||
    p.includes('pay what you can') ||
    p.includes('aporte') ||
    p.includes('voluntari') ||
    p === '0k'
  );
}

export function parseEventPrice(
  priceStr: string,
  currencyCode: string = 'USD'
): number | null {
  if (!priceStr) return 0;
  const cleaned = priceStr.trim().toLowerCase();
  if (isFreeOrDonation(cleaned)) return 0;

  const withoutRestricted = cleaned.replace(
    /\([^)]*\b(?:members?|students?|enrolled)\b[^)]*\)/gi,
    ' '
  );
  const withoutTimes = withoutRestricted.replace(
    /\b\d{1,2}(?::\d{2})\s*(?:a\.?m\.?|p\.?m\.?|a|p)?\b|\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?|a|p)\b/gi,
    ' '
  );

  if (currencyCode === 'COP') {
    if (/\busd\b/i.test(cleaned)) {
      return null;
    }
    const copValues: number[] = [];
    for (const m of withoutTimes.matchAll(
      /(\d+(?:\.\d+)?)\s*(?:[-–—]\s*\d+(?:\.\d+)?)?\s*k\b/gi
    )) {
      copValues.push(parseFloat(m[1]));
    }
    for (const m of withoutTimes.matchAll(/(\d{1,3})[.,](\d{3})/g)) {
      copValues.push(parseInt(m[1], 10) + parseInt(m[2], 10) / 1000);
    }
    for (const m of withoutTimes.matchAll(/\b(\d{4,6})\b/g)) {
      copValues.push(parseInt(m[1], 10) / 1000);
    }
    if (copValues.length > 0) {
      return Math.min(...copValues);
    }
    const smallNums: number[] = [];
    for (const m of withoutTimes.matchAll(/\b(\d{1,3})\b/g)) {
      smallNums.push(parseInt(m[1], 10));
    }
    return smallNums.length > 0 ? Math.min(...smallNums) : null;
  }

  const usdValues: number[] = [];
  if (withoutTimes.includes('$')) {
    for (const m of withoutTimes.matchAll(/\$\s*(\d+(?:\.\d+)?)/g)) {
      usdValues.push(parseFloat(m[1]));
    }
  } else {
    for (const m of withoutTimes.matchAll(/\b(\d+(?:\.\d+)?)\b/g)) {
      usdValues.push(parseFloat(m[1]));
    }
  }
  return usdValues.length > 0 ? Math.min(...usdValues) : null;
}

export function formatPriceValue(
  val: number,
  config: CityPriceConfig,
  lang: 'en' | 'es' = 'en'
): string {
  if (val === 0) return lang === 'es' ? 'Gratis' : 'Free';
  return config.unitSuffix ? `${val}${config.unitSuffix}` : `${config.currencySymbol}${val}`;
}

export function formatPriceReadout(
  val: number,
  config: CityPriceConfig,
  lang: 'en' | 'es' = 'en'
): string {
  if (val <= 0 || config.maxPrice <= 0)
    return lang === 'es' ? 'Gratis / donación' : 'Free / donation';
  const capped = Math.min(val, config.maxPrice);
  if (capped === config.underValue) return translateUpTo(config.underLabel, lang);
  return `${lang === 'es' ? 'Hasta' : 'Up to'} ${formatPriceValue(capped, config, lang)}`;
}

/** Config labels like "Up to 20k" carry English glue; translate for display. */
export function translateUpTo(label: string, lang: 'en' | 'es'): string {
  if (lang !== 'es') return label;
  return label.replace(/^up to /i, 'Hasta ');
}

export function getEffectivePriceConfig(
  baseConfig: CityPriceConfig,
  events: { parsedPrice: number | null }[]
): CityPriceConfig {
  if (events.length === 0) {
    return baseConfig;
  }
  let highestEventPrice = 0;
  for (const ev of events) {
    if (ev.parsedPrice !== null && ev.parsedPrice > highestEventPrice) {
      highestEventPrice = ev.parsedPrice;
    }
  }
  const rawCap = Math.min(baseConfig.maxPrice, highestEventPrice);
  const maxPrice = rawCap > 0 && rawCap < 1 ? rawCap : Math.floor(rawCap);
  const step =
    maxPrice === 0
      ? baseConfig.step
      : maxPrice < 1
      ? maxPrice
      : maxPrice % baseConfig.step === 0 && maxPrice >= baseConfig.step * 2
      ? baseConfig.step
      : 1;
  const midVal =
    maxPrice < 1 ? Number((maxPrice / 2).toFixed(2)) : Math.round(maxPrice / 2);
  return {
    ...baseConfig,
    maxPrice,
    step,
    midLabel: formatPriceValue(midVal, baseConfig),
  };
}