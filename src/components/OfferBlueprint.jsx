const Field = ({ label, children }) => (
  <div><p className="label mb-1">{label}</p><div className="text-sm">{children || <span className="text-ink-300">Your coach will fill this in</span>}</div></div>
);

export default function OfferBlueprint({ offer = {} }) {
  return (
    <div className="space-y-5">
      <div className="pattern-band rounded-brand bg-ink text-gold p-5">
        <p className="subhead text-[10px] text-white/70">Offer name</p>
        <h3 className="font-display font-black uppercase text-3xl sm:text-4xl leading-none text-white mt-1">{offer.name || 'Unnamed offer'}</h3>
        {offer.subtitle && <p className="mt-2 text-sm text-gold">{offer.subtitle}</p>}
        {offer.one_liner && <p className="mt-3 text-sm text-white/90 font-light">{offer.one_liner}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Target customer">{offer.target_customer}</Field>
        <Field label="Offer level">{offer.offer_level}</Field>
        <Field label="Core problem">{offer.core_problem}</Field>
        <Field label="Transformation">{offer.transformation}</Field>
      </div>
      <Field label="Core promise">{offer.core_promise}</Field>
      <Field label="Positioning statement">{offer.positioning_statement}</Field>

      <div>
        <p className="label mb-2">Core elements ({offer.components?.length ?? 0})</p>
        {offer.components?.length ? (
          <ol className="space-y-2">
            {offer.components.map((c, i) => (
              <li key={i} className="rounded-brand border border-ink-100 p-3">
                <p className="font-semibold text-sm"><span className="text-gold-600 font-display text-lg mr-1">{i + 1}.</span>{c.name}</p>
                {c.benefit && <p className="text-sm mt-1">{c.benefit}</p>}
                {c.feature_detail && <p className="text-xs text-ink-500 mt-1">What they get: {c.feature_detail}</p>}
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-ink-300">Not defined yet</p>}
      </div>

      {offer.bonuses?.length > 0 && (
        <div>
          <p className="label mb-2">Bonuses</p>
          <ul className="space-y-1.5">{offer.bonuses.map((b, i) => (
            <li key={i} className="text-sm"><b>{b.name}</b>{b.objection_addressed && <span className="ml-1 rounded bg-gold-100 px-1.5 py-0.5 text-[10px] uppercase tracking-wide">{b.objection_addressed}</span>} — {b.benefit}</li>
          ))}</ul>
        </div>
      )}
      {offer.milestones?.length > 0 && (
        <div>
          <p className="label mb-2">Milestones</p>
          <ul className="space-y-1.5 text-sm">{offer.milestones.map((m, i) => <li key={i}><b>{m.when}:</b> {m.activity_goal}{m.outcome_goal && <> → <i>{m.outcome_goal}</i></>}</li>)}</ul>
        </div>
      )}
      {offer.offer_suite?.length > 0 && (
        <div>
          <p className="label mb-2">Offer suite → North Star</p>
          <ol className="space-y-1.5 text-sm">{offer.offer_suite.map((s, i) => <li key={i}><b>{s.level}:</b> {s.name} {s.price_hint && <span className="text-ink-500">({s.price_hint})</span>}</li>)}</ol>
        </div>
      )}
      {offer.messaging?.length > 0 && (
        <div><p className="label mb-2">Messaging</p><ul className="list-disc ml-5 text-sm space-y-1">{offer.messaging.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
      )}
    </div>
  );
}
