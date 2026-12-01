const money = (n) => (typeof n === 'number' && n > 0 ? `$${n.toLocaleString()}` : '—');

export default function PricingPanel({ offer = {}, profile = {} }) {
  const pr = offer.pricing ?? {}, m = pr.math ?? {};
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        {[['Recommended', pr.recommended_price, true], ['Minimum viable', m.minimumViablePrice], ['Value anchor', m.valueAnchorPrice]].map(([l, v, hi]) => (
          <div key={l} className={`rounded-brand p-3 border ${hi ? 'bg-gold border-ink' : 'border-ink-100'}`}>
            <p className="label text-[10px] text-ink-600">{l}</p>
            <p className="font-display font-black text-2xl sm:text-3xl mt-1">{money(v)}</p>
          </div>
        ))}
      </div>
      <div className="rounded-brand border border-ink-100 p-3 text-sm space-y-1">
        <p className="label">The math (Millions From The Stage, Ch. 12)</p>
        <p>Cost to deliver: <b>{money(m.costToDeliver ?? profile.cost_to_deliver)}</b> · Target margin: <b>{Math.round((m.targetMargin ?? 0.5) * 100)}%</b></p>
        <p>Minimum viable price = cost ÷ (1 − margin) = <b>{money(m.minimumViablePrice)}</b></p>
        <p>Client result value: <b>{profile.client_result_value || '—'}</b> → anchor at about half the value: <b>{money(m.valueAnchorPrice)}</b>{m.roiMultipleAtAnchor ? ` (${m.roiMultipleAtAnchor}× ROI for the client)` : ''}</p>
        {m.notes?.map((n) => <p key={n} className="text-xs text-ink-500">• {n}</p>)}
      </div>
      {pr.rationale && <div><p className="label mb-1">Rationale</p><p className="text-sm">{pr.rationale}</p></div>}
      {pr.tiers?.length > 0 && (
        <div className="overflow-x-auto">
          <p className="label mb-2">Tiers</p>
          <table className="w-full text-sm border-collapse">
            <thead><tr className="text-left border-b border-ink">{['Tier', 'Price', 'Includes', 'Best for'].map((h) => <th key={h} className="py-1.5 pr-3 font-semibold">{h}</th>)}</tr></thead>
            <tbody>{pr.tiers.map((t, i) => (
              <tr key={i} className="border-b border-ink-100 align-top">
                <td className="py-2 pr-3 font-medium">{t.name}</td>
                <td className="py-2 pr-3 whitespace-nowrap">{money(t.price)}{t.raised_to_floor && <span className="block text-[10px] text-red-700">raised to floor</span>}</td>
                <td className="py-2 pr-3">{t.includes}</td><td className="py-2">{t.best_for}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
      )}
      {pr.payment_options?.length > 0 && <div><p className="label mb-1">Payment options</p><ul className="list-disc ml-5 text-sm">{pr.payment_options.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {pr.value_anchor_explanation && <div><p className="label mb-1">How to present the value</p><p className="text-sm">{pr.value_anchor_explanation}</p></div>}
      {pr.test_plan && <div><p className="label mb-1">Test & adjust</p><p className="text-sm">{pr.test_plan}</p></div>}
      {!pr.recommended_price && <p className="text-sm text-ink-400">Your coach will build pricing once it knows your cost to deliver and the value of your client&apos;s result. Just tell it in the chat.</p>}
    </div>
  );
}
