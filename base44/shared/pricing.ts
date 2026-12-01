/**
 * Deterministic pricing math from "Millions From The Stage", Chapter 12 (Designing):
 *   Step 1  cost to deliver
 *   Step 2  desired profit margin (baseline 30–50%)
 *   Step 3  minimum viable price = cost ÷ (1 − margin)
 *   Step 4  anchor to value (e.g. price ≈ half of the client's result value → strong ROI)
 * The coach's LLM output is checked against these numbers so recommendations never fall below
 * the minimum viable price and the arithmetic shown to clients is correct.
 */
export interface PricingInputs {
  costToDeliver?: number | null;
  targetMargin?: number | null; // 0.3 = 30%; also accepts 30
  clientResultValue?: number | null; // financial value of the transformation to the client
}

export interface PricingMath {
  costToDeliver: number | null;
  targetMargin: number;
  minimumViablePrice: number | null;
  valueAnchorPrice: number | null;
  valueRange: [number, number] | null;
  roiMultipleAtAnchor: number | null;
  notes: string[];
}

export function normalizeMargin(m?: number | null): number {
  if (m == null || Number.isNaN(m)) return 0.5;
  const v = m > 1 ? m / 100 : m;
  return Math.min(0.9, Math.max(0.05, v));
}

export function roundPrice(n: number, up = false): number {
  // "Premium" price points: under 1k end in 7 on a 50 step (e.g. 497); above, a 500 step minus 3 (e.g. 2,497).
  // up=true never returns a value below n (used when enforcing the minimum viable price).
  if (n <= 0) return 0;
  const step = n < 1000 ? 50 : 500;
  const r = (up ? Math.ceil : Math.round)((n + 3) / step) * step - 3;
  return Math.max(7, r);
}

export function computePricing(inp: PricingInputs): PricingMath {
  const notes: string[] = [];
  const margin = normalizeMargin(inp.targetMargin);
  const cost = inp.costToDeliver && inp.costToDeliver > 0 ? inp.costToDeliver : null;
  const value = inp.clientResultValue && inp.clientResultValue > 0 ? inp.clientResultValue : null;
  const mvp = cost ? Math.ceil(cost / (1 - margin)) : null;
  if (!cost) notes.push('Cost to deliver unknown — minimum viable price not calculated yet.');
  if (inp.targetMargin == null) notes.push('No margin given — using the 50% example margin from the methodology.');
  const anchor = value ? Math.round(value / 2) : null;
  const range: [number, number] | null = value ? [Math.round(value * 0.25), Math.round(value * 0.5)] : null;
  if (!value) notes.push('Client result value unknown — value anchor not calculated yet.');
  if (mvp && anchor && anchor < mvp) notes.push('Value anchor is below the minimum viable price: increase the transformation, reduce delivery cost, or rethink the offer.');
  return {
    costToDeliver: cost,
    targetMargin: margin,
    minimumViablePrice: mvp,
    valueAnchorPrice: anchor,
    valueRange: range,
    roiMultipleAtAnchor: anchor && value ? +(value / anchor).toFixed(1) : null,
    notes,
  };
}

/** Pulls a number out of free text like "$5,000", "5k", "about 12000 dollars". */
export function parseMoney(s?: string | number | null): number | null {
  if (s == null) return null;
  if (typeof s === 'number') return Number.isFinite(s) ? s : null;
  const m = String(s).toLowerCase().replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(k|m)?/);
  if (!m) return null;
  let n = parseFloat(m[1]);
  if (m[2] === 'k') n *= 1_000;
  if (m[2] === 'm') n *= 1_000_000;
  return n;
}

/** Enforces the floor: any recommended tier price below the MVP is flagged and raised. */
export function enforceFloor<T extends { price?: number; name?: string }>(tiers: T[], mvp: number | null): { tiers: T[]; warnings: string[] } {
  const warnings: string[] = [];
  if (!mvp) return { tiers, warnings };
  const fixed = tiers.map((t) => {
    if (typeof t.price === 'number' && t.price > 0 && t.price < mvp) {
      warnings.push(`${t.name ?? 'A tier'} was priced at $${t.price.toLocaleString()} — below the minimum viable price of $${mvp.toLocaleString()}. Raised to protect your margin.`);
      return { ...t, price: roundPrice(mvp, true), raised_to_floor: true };
    }
    return t;
  });
  return { tiers: fixed, warnings };
}
