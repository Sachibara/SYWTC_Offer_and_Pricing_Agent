import { describe, it, expect, vi } from 'vitest';
import { parseUsptoResponse, assessRisk, similarity, searchUspto, buildUsptoQuery, normalizeMark } from '../base44/shared/trademark.ts';

const sample = { hits: { hits: [
  { _source: { wordmark: 'PITCH YOUR WAY TO CASH', id: 97000001, registrationId: '7000001', alive: true, ownerName: ['Speak Your Way To Cash LLC'], internationalClass: ['IC 041'], goodsAndServices: ['Educational services'] } },
  { _source: { wordmark: 'PITCH YOUR WAY', id: 88000002, alive: false, internationalClass: ['IC 035'] } },
  { _source: { wordmark: 'UNRELATED BAKERY', id: 77000003, alive: true, internationalClass: ['IC 030'] } },
] } };

describe('trademark search', () => {
  it('normalizes marks', () => { expect(normalizeMark('Pitch Your Way to Cash®')).toBe('pitch your way to cash'); });
  it('scores similarity', () => { expect(similarity('Fit in 40', 'FIT IN 40')).toBe(1); expect(similarity('Revenue Lab', 'Bakery')).toBeLessThan(0.3); });
  it('parses USPTO payloads defensively', () => {
    const hits = parseUsptoResponse(sample, 'Pitch Your Way to Cash');
    expect(hits[0]).toMatchObject({ wordmark: 'PITCH YOUR WAY TO CASH', status: 'live', serial: '97000001', classes: ['41'] });
    expect(hits[0].url).toContain('tsdr.uspto.gov');
    expect(parseUsptoResponse({}, 'x')).toEqual([]);
  });
  it('flags exact live matches in relevant classes as high risk', () => {
    const r = assessRisk('Pitch Your Way to Cash', parseUsptoResponse(sample, 'Pitch Your Way to Cash'));
    expect(r.risk).toBe('high');
  });
  it('never calls a name available when nothing is found', () => {
    const r = assessRisk('Zyxquo Method', []);
    expect(r.risk).toBe('low_in_results');
    expect(r.risk_summary).toMatch(/NOT clearance/);
    expect(r.risk_summary.toLowerCase()).not.toMatch(/\bavailable\b/);
  });
  it('returns a pending record with manual links when USPTO is unreachable', async () => {
    const f = vi.fn().mockRejectedValue(new Error('network down'));
    const rec = await searchUspto('Signal Offer Lab', f as any);
    expect(rec.status).toBe('pending_verification');
    expect(rec.manual_links.map((l) => l.label)).toContain('WIPO Global Brand Database');
    expect(rec.disclaimer).toMatch(/not a legal clearance/);
  });
  it('posts a well-formed query and records source + date', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => sample });
    const rec = await searchUspto('Pitch Your Way to Cash', f as any, 'https://example.test/tm', new Date('2026-11-11T00:00:00Z'));
    const body = JSON.parse(f.mock.calls[0][1].body);
    expect(body).toEqual(buildUsptoQuery('Pitch Your Way to Cash'));
    expect(rec).toMatchObject({ status: 'searched', risk: 'high', searched_at: '2026-11-11T00:00:00.000Z', jurisdiction: 'United States' });
  });
});
