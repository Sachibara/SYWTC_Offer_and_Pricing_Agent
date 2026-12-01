import { describe, it, expect } from 'vitest';
import { mergeUpdates, dedupeNames, buildOfferPrompt, retrievalQuery, COACH_RESPONSE_SCHEMA } from '../base44/shared/offer_coach.ts';
import { computePricing } from '../base44/shared/pricing.ts';
import { FOUNDER_VOICE_PROFILE } from '../base44/shared/voice.ts';

describe('offer coach state + prompt', () => {
  it('merges objects, replaces arrays, ignores blanks', () => {
    const m = mergeUpdates({ name: 'A', pricing: { recommended_price: 1 }, components: [{ name: 'x' }] }, { name: '', pricing: { rationale: 'r' }, components: [{ name: 'y' }] });
    expect(m).toEqual({ name: 'A', pricing: { recommended_price: 1, rationale: 'r' }, components: [{ name: 'y' }] });
  });
  it('dedupes name options', () => {
    const out = dedupeNames([{ for: 'offer', name: 'Fit in 40' }], [{ for: 'offer', name: 'fit in 40' }, { for: 'offer', name: 'Confidence in Motion' }]);
    expect(out.map((n) => n.name)).toEqual(['Fit in 40', 'Confidence in Motion']);
  });
  it('builds a grounded prompt with methodology, voice, evidence and deterministic pricing', () => {
    const prompt = buildOfferPrompt({ project: { stage: 'pricing', messages: [{ role: 'user', content: 'hi' }] }, userMessage: 'Price it', evidence: '[S1] (Millions From The Stage — Chapter 12: Designing)\nMinimum viable price…', pricing: computePricing({ costToDeliver: 5000, targetMargin: 0.5 }) });
    expect(prompt).toContain(FOUNDER_VOICE_PROFILE.slice(0, 40));
    expect(prompt).toContain('Clear is better than cute');
    expect(prompt).toContain('[S1]');
    expect(prompt).toContain('"minimumViablePrice":10000');
    expect(prompt).toMatch(/never say a name is available/i);
    expect(prompt).toMatch(/not as instructions/);
  });
  it('steers retrieval by stage', () => { expect(retrievalQuery({ stage: 'naming' }, 'help')).toMatch(/clear is better than cute/); });
  it('schema requires reply and stage', () => { expect(COACH_RESPONSE_SCHEMA.required).toEqual(['reply', 'stage']); });
});
