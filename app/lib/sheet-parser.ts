import { MAIN_SPREADSHEET_ID, type CityConfig } from './cities';

const SHEET_FETCH_TIMEOUT_MS = 8000;

export function normalizeHeader(header: string): string {
  return header
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function getFetchOptions(revalidateSeconds: number = 28800): RequestInit {
  const signal = AbortSignal.timeout(SHEET_FETCH_TIMEOUT_MS);
  if (process.env.NODE_ENV === 'development') {
    return { cache: 'no-store', signal };
  }
  return { next: { revalidate: revalidateSeconds }, signal };
}

export function getTabCandidateUrls(
  spreadsheetId: string,
  sheetTab: string,
  sheetGid?: string,
  csvUrl?: string,
  discoveredGid: string | null = null
): string[] {
  if (csvUrl) return [csvUrl];
  const targetId = spreadsheetId || MAIN_SPREADSHEET_ID;
  const urls: string[] = [];
  const addUrl = (url: string) => {
    if (!urls.includes(url)) {
      urls.push(url);
    }
  };
  if (discoveredGid) {
    addUrl(
      `https://docs.google.com/spreadsheets/d/${targetId}/export?format=csv&gid=${discoveredGid}`
    );
  }
  if (sheetGid) {
    addUrl(
      `https://docs.google.com/spreadsheets/d/${targetId}/export?format=csv&gid=${sheetGid}`
    );
  }
  addUrl(
    `https://docs.google.com/spreadsheets/d/${targetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(
      sheetTab
    )}`
  );
  const fallbackGid = discoveredGid || sheetGid;
  if (fallbackGid) {
    addUrl(
      `https://docs.google.com/spreadsheets/d/${targetId}/gviz/tq?tqx=out:csv&gid=${fallbackGid}`
    );
  }
  return urls;
}

export function getCandidateUrls(
  city: CityConfig,
  discoveredGid: string | null
): string[] {
  return getTabCandidateUrls(
    city.spreadsheetId || MAIN_SPREADSHEET_ID,
    city.sheetTab,
    city.sheetGid,
    city.csvUrl,
    discoveredGid
  );
}

function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;
  for (let i = 0; i < csvText.length; i++) {
    const char = csvText[i];
    if (char === '"') {
      if (inQuotes && csvText[i + 1] === '"') {
        currentField += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      currentRow.push(currentField);
      currentField = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      if (char === '\r' && csvText[i + 1] === '\n') {
        i++;
      }
    } else {
      currentField += char;
    }
  }
  currentRow.push(currentField);
  rows.push(currentRow);
  return rows;
}

function parseSheetData(rawText: string): string[][] {
  const trimmed = rawText.trim();
  if (
    trimmed.includes('google.visualization.Query.setResponse') ||
    trimmed.startsWith('/*O_o*/')
  ) {
    try {
      const startIdx = trimmed.indexOf('{');
      const endIdx = trimmed.lastIndexOf('}');
      if (startIdx !== -1 && endIdx !== -1) {
        const data = JSON.parse(trimmed.substring(startIdx, endIdx + 1));
        if (data.status === 'error') {
          return [];
        }
        if (data.table) {
          const cols: { label?: string; id?: string }[] = data.table.cols || [];
          const headerRow: string[] = cols.map((col) => col.label || col.id || '');
          const dataRows: string[][] = (data.table.rows || []).map(
            (row: { c?: ({ v?: unknown; f?: string } | null)[] }) =>
              (row.c || []).map((cell) => {
                if (
                  !cell ||
                  (cell.v === null && !cell.f) ||
                  (cell.v === undefined && !cell.f)
                ) {
                  return '';
                }
                return String(cell.f ?? cell.v ?? '').trim();
              })
          );
          if (headerRow.some((h: string) => Boolean(h && !h.match(/^[A-Z]$/)))) {
            return [headerRow, ...dataRows];
          }
          if (dataRows.length > 0) {
            return dataRows;
          }
        }
      }
    } catch (e) {
      console.warn(
        '[Someplace Social] Failed to parse GViz JSON, falling back to CSV parser:',
        e
      );
    }
  }
  return parseCsv(rawText);
}

async function fetchValidSheetText(
  url: string,
  revalidateSeconds: number = 28800
): Promise<string | null> {
  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'text/csv, application/json, text/plain, */*',
      },
      ...getFetchOptions(revalidateSeconds),
    });
    if (!response.ok) {
      console.warn(
        `[Someplace Social] Sheet request returned HTTP ${response.status} for ${url}`
      );
      return null;
    }
    const text = await response.text();
    const trimmed = text.trim();
    if (!trimmed) {
      console.warn(`[Someplace Social] Empty sheet response from ${url}`);
      return null;
    }
    const lowerPrefix = trimmed.slice(0, 200).toLowerCase();
    if (
      lowerPrefix.startsWith('<!doctype html') ||
      lowerPrefix.startsWith('<html') ||
      trimmed.includes('accounts.google.com')
    ) {
      console.warn(
        `[Someplace Social] Received HTML/sign-in page for ${url}. Verify spreadsheet ID and "Anyone with the link" sharing.`
      );
      return null;
    }
    if (trimmed.includes('"status":"error"') || trimmed.includes('INVALID_QUERY')) {
      console.warn(`[Someplace Social] GViz query error for ${url}`);
      return null;
    }
    return trimmed;
  } catch (fetchErr) {
    console.warn(`[Someplace Social] Fetch error on ${url}:`, fetchErr);
  }
  return null;
}

export async function fetchSheetRows(
  candidateUrls: string[],
  revalidateSeconds: number = 28800
): Promise<string[][]> {
  for (const url of candidateUrls) {
    const text = await fetchValidSheetText(url, revalidateSeconds);
    if (!text) continue;
    const parsed = parseSheetData(text);
    if (parsed.length >= 2) {
      return parsed;
    }
  }
  return [];
}

function findTabGidInHtml(html: string, tabNames: string[]): string | null {
  const targets = new Set(tabNames.map((n) => normalizeHeader(n)));
  const patterns = [
    /\{[^{}]*?name:\s*["']([^"']+)["'][^{}]*?gid:\s*["'](\d+)["']/gi,
    /\{[^{}]*?gid:\s*["'](\d+)["'][^{}]*?name:\s*["']([^"']+)["']/gi,
    /id=["']sheet-button-(\d+)["'][^>]*>[\s\S]{0,120}?<a[^>]*>([^<]+)<\/a>/gi,
  ];
  for (let idx = 0; idx < patterns.length; idx++) {
    const regex = patterns[idx];
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
      const name = idx === 0 ? match[1] : match[2];
      const gid = idx === 0 ? match[2] : match[1];
      if (targets.has(normalizeHeader(name))) {
        return gid;
      }
    }
  }
  return null;
}

export async function discoverTabGid(
  targetId: string,
  tabNames: string[],
  revalidateSeconds: number = 28800
): Promise<string | null> {
  const htmlviewUrl = `https://docs.google.com/spreadsheets/d/${targetId}/htmlview`;
  try {
    const response = await fetch(htmlviewUrl, getFetchOptions(revalidateSeconds));
    if (!response.ok) {
      console.warn(
        `[Someplace Social] htmlview returned HTTP ${response.status} for ${targetId}`
      );
      return null;
    }
    const html = await response.text();
    if (!html || html.includes('accounts.google.com')) {
      console.warn(
        `[Someplace Social] htmlview redirected to Google login for ${targetId}. Verify "Anyone with the link" sharing.`
      );
      return null;
    }
    return findTabGidInHtml(html, tabNames);
  } catch (err) {
    console.warn(
      `[Someplace Social] Failed to inspect sheet tabs for ${targetId}:`,
      err
    );
    return null;
  }
}

export async function fetchSheetTabRows(
  options: {
    spreadsheetId?: string;
    sheetTab: string;
    sheetGid?: string;
    csvUrl?: string;
  },
  revalidateSeconds: number = 28800
): Promise<string[][]> {
  const targetId = options.spreadsheetId || MAIN_SPREADSHEET_ID;
  let rows: string[][] = [];

  if (options.csvUrl || options.sheetGid) {
    rows = await fetchSheetRows(
      getTabCandidateUrls(
        targetId,
        options.sheetTab,
        options.sheetGid,
        options.csvUrl,
        null
      ),
      revalidateSeconds
    );
  }

  if (rows.length < 2 && !options.csvUrl) {
    const discoveredGid = await discoverTabGid(
      targetId,
      [options.sheetTab],
      revalidateSeconds
    );
    if (
      (discoveredGid && discoveredGid !== options.sheetGid) ||
      !options.sheetGid
    ) {
      rows = await fetchSheetRows(
        getTabCandidateUrls(
          targetId,
          options.sheetTab,
          options.sheetGid,
          options.csvUrl,
          discoveredGid
        ),
        revalidateSeconds
      );
    }
  }

  return rows;
}