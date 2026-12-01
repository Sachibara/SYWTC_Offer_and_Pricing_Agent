/**
 * Preliminary trademark knock-out search.
 *
 * Live source: USPTO Trademark Search (tmsearch.uspto.gov) — the public search system that replaced
 * TESS. Its JSON endpoint is undocumented, so the URL is configurable through the
 * USPTO_TMSEARCH_URL secret and every response is parsed defensively. If the call fails, the record
 * is saved with status "pending_verification" and manual-search links. The app never declares a
 * name "available" or "cleared".
 *
 * Other jurisdictions (WIPO Global Brand Database, EUIPO TMview, CIPO) have no free public API, so
 * the app returns pre-filled manual-search links for them.
 */
export const DEFAULT_USPTO_TMSEARCH_URL = 'https://tmsearch.uspto.gov/prod-stage-v1-0-0/tmsearch';

export const DISCLAIMER =
  'Preliminary automated knock-out search only. This is not a legal clearance opinion and does not ' +
  'mean the name is available. Before you invest in a name, have a trademark attorney run a full ' +
  'clearance search covering phonetic variants, common-law use and the classes you need.';

export interface MarkHit {
  wordmark: string;
  serial?: string;
  registration?: string;
  status: 'live' | 'dead' | 'unknown';
  owner?: string;
  classes?: string[];
  goods_services?: string;
  filed?: string;
  url?: string;
  similarity: number; // 0..1
}

export interface TrademarkRecord {
  name: string;
  jurisdiction: string;
  source: string;
  searched_at: string;
  status: 'searched' | 'pending_verification';
  risk: 'high' | 'elevated' | 'low_in_results' | 'unknown';
  risk_summary: string;
  conflicts: MarkHit[];
  manual_links: { label: string; url: string }[];
  error?: string;
  disclaimer: string;
}

export function normalizeMark(s: string): string {
  return (s || '')
    .toLowerCase()
    .replace(/[®™℠]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Dice coefficient on character bigrams (0..1) — a cheap look-alike measure. */
export function similarity(a: string, b: string): number {
  const x = normalizeMark(a).replace(/ /g, ''), y = normalizeMark(b).replace(/ /g, '');
  if (!x || !y) return 0;
  if (x === y) return 1;
  const grams = (s: string) => { const m = new Map<string, number>(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) ?? 0) + 1); } return m; };
  const gx = grams(x), gy = grams(y);
  let inter = 0;
  for (const [g, n] of gx) inter += Math.min(n, gy.get(g) ?? 0);
  return (2 * inter) / (Math.max(1, x.length - 1) + Math.max(1, y.length - 1));
}

export function buildUsptoQuery(name: string, size = 50) {
  const q = normalizeMark(name);
  return {
    query: {
      bool: {
        should: [
          { match_phrase: { WM: { query: q, boost: 5 } } },
          { match: { WM: { query: q, boost: 2 } } },
          { match_phrase: { PM: { query: q, boost: 2 } } },
        ],
        minimum_should_match: 1,
      },
    },
    size,
    _source: {
      includes: ['alive', 'wordmark', 'wordmarkPseudoText', 'id', 'registrationId', 'ownerName',
        'internationalClass', 'goodsAndServices', 'filedDate', 'registrationDate', 'markType'],
    },
  };
}

/** Accepts the Elasticsearch-style payload tmsearch returns, tolerating field-name drift. */
export function parseUsptoResponse(json: unknown, name: string): MarkHit[] {
  const anyJ = json as Record<string, any>;
  const rows: any[] = anyJ?.hits?.hits ?? anyJ?.results ?? anyJ?.docs ?? [];
  return rows
    .map((r) => r?._source ?? r)
    .filter((s) => s && (s.wordmark || s.wordmarkPseudoText || s.markLiteralElement))
    .map((s) => {
      const wordmark = String(s.wordmark ?? s.wordmarkPseudoText ?? s.markLiteralElement);
      const serial = s.id != null ? String(s.id) : s.serialNumber != null ? String(s.serialNumber) : undefined;
      const alive = s.alive ?? s.isLive ?? (typeof s.status === 'string' ? /live|registered|pending/i.test(s.status) : undefined);
      const classes = ([] as any[]).concat(s.internationalClass ?? s.classes ?? []).map((c) => String(parseInt(String(c).replace(/^IC\s*/i, ''), 10))).filter((c) => c !== 'NaN');
      return {
        wordmark,
        serial,
        registration: s.registrationId ? String(s.registrationId) : undefined,
        status: alive === true ? 'live' : alive === false ? 'dead' : 'unknown',
        owner: Array.isArray(s.ownerName) ? s.ownerName.join('; ') : s.ownerName,
        classes,
        goods_services: Array.isArray(s.goodsAndServices) ? s.goodsAndServices.join(' | ').slice(0, 400) : (s.goodsAndServices ?? '').toString().slice(0, 400),
        filed: s.filedDate,
        url: serial ? `https://tsdr.uspto.gov/#caseNumber=${serial}&caseSearchType=US_APPLICATION&caseType=DEFAULT&searchType=statusSearch` : undefined,
        similarity: +similarity(name, wordmark).toFixed(2),
      } as MarkHit;
    })
    .sort((a, b) => b.similarity - a.similarity);
}

// Nice classes most relevant to coaching/education/speaking offers.
export const RELEVANT_CLASSES = ['9', '16', '35', '41', '42', '44', '45'];

export function assessRisk(name: string, hits: MarkHit[]): Pick<TrademarkRecord, 'risk' | 'risk_summary' | 'conflicts'> {
  const live = hits.filter((h) => h.status !== 'dead');
  const relevant = (h: MarkHit) => !h.classes?.length || h.classes.some((c) => RELEVANT_CLASSES.includes(c));
  const exact = live.filter((h) => h.similarity >= 0.95);
  const close = live.filter((h) => h.similarity >= 0.7 && h.similarity < 0.95 && relevant(h));
  const conflicts = [...exact, ...close].slice(0, 8);
  if (exact.some(relevant)) {
    return { risk: 'high', conflicts, risk_summary: `A live USPTO record matches "${name}" exactly in a class relevant to coaching/education services. Treat this name as high risk and consider alternatives.` };
  }
  if (exact.length || close.length) {
    return { risk: 'elevated', conflicts, risk_summary: `Found ${exact.length + close.length} live USPTO record(s) that look or sound similar. An attorney should review likelihood of confusion before you adopt this name.` };
  }
  return { risk: 'low_in_results', conflicts: [], risk_summary: `No close live matches appeared in the USPTO search results for "${name}". This is encouraging but NOT clearance: it does not cover phonetic variants, design marks, state registrations or unregistered (common-law) use.` };
}

export function manualLinks(name: string): { label: string; url: string }[] {
  const q = encodeURIComponent(name);
  return [
    { label: 'USPTO Trademark Search', url: `https://tmsearch.uspto.gov/search/search-results?query=${q}` },
    { label: 'WIPO Global Brand Database', url: `https://branddb.wipo.int/en/quicksearch?by=brandName&v=${q}` },
    { label: 'EUIPO TMview (EU + national offices)', url: `https://www.tmdn.org/tmview/#/tmview/results?page=1&pageSize=30&criteria=C&basicSearch=${q}` },
    { label: 'Canada (CIPO) Trademarks Database', url: `https://ised-isde.canada.ca/cipo/trademark-search/srch?q=${q}` },
  ];
}

export function pendingRecord(name: string, error: string, now = new Date()): TrademarkRecord {
  return {
    name, jurisdiction: 'United States', source: 'USPTO Trademark Search', searched_at: now.toISOString(),
    status: 'pending_verification', risk: 'unknown',
    risk_summary: 'The live USPTO search could not be completed, so verification is still pending. Use the manual search links below or try again later.',
    conflicts: [], manual_links: manualLinks(name), error, disclaimer: DISCLAIMER,
  };
}

export async function searchUspto(name: string, fetchImpl: typeof fetch, url = DEFAULT_USPTO_TMSEARCH_URL, now = new Date()): Promise<TrademarkRecord> {
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', 'user-agent': 'SYWTC-Offer-Agent/1.0' },
      body: JSON.stringify(buildUsptoQuery(name)),
    });
    if (!res.ok) return pendingRecord(name, `USPTO responded ${res.status}`, now);
    const hits = parseUsptoResponse(await res.json(), name);
    return {
      name, jurisdiction: 'United States', source: 'USPTO Trademark Search (live)', searched_at: now.toISOString(),
      status: 'searched', ...assessRisk(name, hits), manual_links: manualLinks(name), disclaimer: DISCLAIMER,
    };
  } catch (e) {
    return pendingRecord(name, e instanceof Error ? e.message : String(e), now);
  }
}
