import { describe, it, expect } from 'vitest';
import { computePricing, parseMoney, enforceFloor, roundPrice, normalizeMargin } from '../base44/shared/pricing.ts';

describe('pricing math (MFTS Ch.12)', () => {
  it('reproduces the book example: $5,000 cost at 50% margin → $10,000 MVP', () => {
    expect(computePricing({ costToDeliver: 5000, targetMargin: 0.5 }).minimumViablePrice).toBe(10000);
  });
  it('accepts margins as percentages', () => { expect(normalizeMargin(40)).toBe(0.4); });
  it('anchors to half the client result value', () => {
    const p = computePricing({ costToDeliver: 5000, targetMargin: 0.5, clientResultValue: 50000 });
    expect(p.valueAnchorPrice).toBe(25000);
    expect(p.roiMultipleAtAnchor).toBe(2);
  });
  it('notes missing inputs instead of inventing numbers', () => {
    const p = computePricing({});
    expect(p.minimumViablePrice).toBeNull();
    expect(p.notes.length).toBeGreaterThan(0);
  });
  it('flags a value anchor below the floor', () => {
    expect(computePricing({ costToDeliver: 9000, targetMargin: 0.5, clientResultValue: 10000 }).notes.join(' ')).toMatch(/below the minimum viable price/);
  });
  it('parses money strings', () => {
    expect(parseMoney('$12,500')).toBe(12500); expect(parseMoney('about 5k')).toBe(5000); expect(parseMoney('1.2m')).toBe(1200000); expect(parseMoney('none')).toBeNull();
  });
  it('raises tiers below the floor and never rounds under it', () => {
    const { tiers, warnings } = enforceFloor([{ name: 'Lite', price: 900 }, { name: 'Pro', price: 15000 }], 10001);
    expect(tiers[0].price).toBeGreaterThanOrEqual(10001);
    expect(tiers[1].price).toBe(15000);
    expect(warnings).toHaveLength(1);
  });
  it('rounds to premium price points', () => { expect(roundPrice(2480)).toBe(2497); expect(roundPrice(480)).toBe(497); });
});
