const money = (n) => (typeof n === 'number' ? `$${n.toLocaleString()}` : n || '—');
const list = (xs, f) => (xs?.length ? xs.map(f).join('\n') : '_Not yet defined_');

export function offerToMarkdown(p) {
  const o = p.offer ?? {}, pr = o.pricing ?? {}, m = pr.math ?? {};
  const tm = p.trademark_checks ?? [];
  return `# ${o.name || p.title}
${o.subtitle ? `_${o.subtitle}_\n` : ''}
**One-liner:** ${o.one_liner || '—'}

**Positioning statement:** ${o.positioning_statement || '—'}

**Core promise:** ${o.core_promise || '—'}

| | |
|---|---|
| Target customer | ${o.target_customer || '—'} |
| Core problem | ${o.core_problem || '—'} |
| Transformation | ${o.transformation || '—'} |
| Offer level | ${o.offer_level || '—'} |

## Core elements
${list(o.components, (c, i) => `${i + 1}. **${c.name}** — ${c.benefit || ''}${c.feature_detail ? `\n   - What you get: ${c.feature_detail}` : ''}${c.why_this_name ? `\n   - Why this name: ${c.why_this_name}` : ''}`)}

## Bonuses
${list(o.bonuses, (b) => `- **${b.name}**${b.objection_addressed ? ` _(answers the ${b.objection_addressed} objection)_` : ''} — ${b.benefit || ''}`)}

## Milestones
${list(o.milestones, (x) => `- **${x.when}:** ${x.activity_goal || ''}${x.outcome_goal ? ` → ${x.outcome_goal}` : ''}`)}

## Pricing
- **Recommended price:** ${money(pr.recommended_price)}
- **Minimum viable price:** ${money(m.minimumViablePrice)} ${m.costToDeliver ? `(cost ${money(m.costToDeliver)} ÷ (1 − ${Math.round((m.targetMargin ?? 0.5) * 100)}% margin))` : ''}
- **Value anchor:** ${money(m.valueAnchorPrice)}
- **Rationale:** ${pr.rationale || '—'}
${pr.tiers?.length ? `\n| Tier | Price | Includes | Best for |\n|---|---|---|---|\n${pr.tiers.map((t) => `| ${t.name} | ${money(t.price)} | ${t.includes || ''} | ${t.best_for || ''} |`).join('\n')}` : ''}
${pr.payment_options?.length ? `\n**Payment options:** ${pr.payment_options.join('; ')}` : ''}
${pr.test_plan ? `\n**Test plan:** ${pr.test_plan}` : ''}

## Offer suite
${list(o.offer_suite, (s) => `- **${s.level}:** ${s.name} ${s.price_hint ? `(${s.price_hint})` : ''} — ${s.outcome || ''}`)}

## Messaging
${list(o.messaging, (s) => `- ${s}`)}

## Trademark research (preliminary)
${tm.length ? tm.map((r) => `- **${r.name}** — ${r.jurisdiction}, ${r.source}, searched ${new Date(r.searched_at).toLocaleDateString()}: ${r.risk_summary}${r.conflicts?.length ? `\n${r.conflicts.map((c) => `  - ${c.wordmark} (${c.status}${c.serial ? `, serial ${c.serial}` : ''}${c.owner ? `, ${c.owner}` : ''}) ${c.url || ''}`).join('\n')}` : ''}`).join('\n') : '_No trademark checks run yet._'}

> ${tm[0]?.disclaimer || 'Trademark results are preliminary and are not legal clearance.'}

## Assumptions to validate
${list(o.risks_and_assumptions, (s) => `- ${s}`)}

---
_Created with the Speak Your Way To Cash® Offer & Pricing Coach. Educational guidance only; no income or results are guaranteed._
`;
}
