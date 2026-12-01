// Runs the real function entry files against the mock SDK: verifies request handling, RLS-scoped
// loading, retrieval wiring, pricing-floor enforcement and persistence. (Live Base44 is not exercised.)
import { state } from './mock_sdk.ts';
const assert = (c: unknown, m: string) => { if (!c) throw new Error('ASSERT: ' + m); };
let handler: (r: Request) => Promise<Response>;
const call = (body: unknown) => handler(new Request('http://x', { method: 'POST', body: JSON.stringify(body) }));

Deno.test('offerCoach: grounded turn, state merge and price floor', async () => {
  state.db = { OfferProject: [{ id: 'p1', title: 'New offer', stage: 'discovery', messages: [], created_by: 'client@example.com' }],
    KnowledgeChunk: [{ chunk_id: 'mfts-1', source_id: 'mfts', source_title: 'Millions From The Stage', source_type: 'book', section: 'Chapter 12: Designing', text: 'Minimum viable price equals total cost to deliver divided by one minus desired profit margin. Anchor your price to the value.' }] };
  state.llm = [{ reply: 'Here is your pricing [S1].', stage: 'pricing', sources_used: ['S1'],
    profile_updates: { cost_to_deliver: 5000, target_margin: 50, client_result_value: '$50,000' },
    offer_updates: { name: 'Revenue Breakthrough Intensive', pricing: { recommended_price: 4000, tiers: [{ name: 'Core', price: 3000 }, { name: 'VIP', price: 25000 }] } },
    name_options: [{ for: 'offer', name: 'Revenue Breakthrough Intensive', why: 'clear outcome' }], suggested_replies: ['Looks good'] }];
  handler = (await import('../../base44/functions/offerCoach/entry.ts')).default;
  const res = await call({ project_id: 'p1', message: 'My cost to deliver is $5,000 and I want 50% margin; clients make $50k. How should I price it?' });
  const out = await res.json();
  assert(res.status === 200, 'status 200: ' + JSON.stringify(out));
  assert(state.llmCalls[0].prompt.includes('[S1] (Millions From The Stage — Chapter 12: Designing'), 'evidence injected into prompt');
  assert(state.llmCalls[0].response_json_schema, 'structured output requested');
  const p = out.project;
  assert(p.offer.pricing.math.minimumViablePrice === 10000, 'MVP computed from client facts');
  assert(p.offer.pricing.recommended_price === 10000, 'recommended price raised to floor');
  assert(p.offer.pricing.tiers[0].price >= 10000 && p.offer.pricing.tiers[1].price === 25000, 'tiers floored');
  assert(out.warnings.length >= 2, 'warnings surfaced');
  assert(p.messages.length === 2 && p.messages[1].citations[0].section === 'Chapter 12: Designing', 'citations stored');
  assert(p.title === 'Revenue Breakthrough Intensive', 'title adopted from offer name');
  assert(p.name_options.length === 1, 'name options saved');
});

Deno.test('offerCoach: rejects empty messages and unknown projects with friendly errors', async () => {
  let r = await call({ project_id: 'p1', message: '  ' });
  assert(r.status === 400, 'empty -> 400');
  r = await call({ project_id: 'nope', message: 'hi' });
  const b = await r.json();
  assert(r.status === 404 && !/stack|Error:/.test(b.error), 'unknown -> 404 without internals');
});

Deno.test('offerCoach: unauthenticated callers are refused', async () => {
  const u = state.user; state.user = null;
  const r = await call({ project_id: 'p1', message: 'hi' });
  state.user = u;
  assert(r.status === 401, 'no user -> 401');
});
