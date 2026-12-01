import { useMemo, useState } from 'react';
import { ExternalLink, ScanSearch, Check } from 'lucide-react';
import Spinner from '@/components/Spinner';

const RISK = {
  high: ['High risk', 'bg-red-600 text-white'],
  elevated: ['Needs review', 'bg-orange-500 text-white'],
  low_in_results: ['No close match in results', 'bg-green-700 text-white'],
  unknown: ['Verification pending', 'bg-ink-300 text-ink'],
};

export default function NamesPanel({ project, onCheck, checking, onChoose }) {
  const [extra, setExtra] = useState('');
  const checks = useMemo(() => Object.fromEntries((project.trademark_checks ?? []).map((r) => [r.name.toLowerCase(), r])), [project.trademark_checks]);
  const groups = useMemo(() => {
    const g = {};
    for (const n of project.name_options ?? []) (g[n.for || 'offer'] ??= []).push(n);
    return g;
  }, [project.name_options]);
  const current = [project.offer?.name, ...(project.offer?.components ?? []).map((c) => c.name)].filter(Boolean);

  return (
    <div className="space-y-6">
      <p className="text-sm text-ink-600">Tap <b>Check</b> to run a preliminary USPTO knock-out search on any name. Results show sources, dates and possible conflicts — they are <b>not</b> legal clearance.</p>

      {current.length > 0 && (
        <div>
          <p className="label mb-2">Names in your blueprint</p>
          <div className="flex flex-wrap gap-2">
            {current.map((n) => <NameChip key={n} name={n} rec={checks[n.toLowerCase()]} onCheck={onCheck} checking={checking} />)}
          </div>
          <button className="btn-black mt-3 text-xs px-3 py-1.5" disabled={!!checking} onClick={() => onCheck(current.slice(0, 6))}><ScanSearch size={14} /> Check all blueprint names</button>
        </div>
      )}

      {Object.entries(groups).map(([forWhat, names]) => (
        <div key={forWhat}>
          <p className="label mb-2">Options for: {forWhat}</p>
          <ul className="space-y-2">
            {names.slice(-9).reverse().map((n) => (
              <li key={n.name} className="rounded-brand border border-ink-100 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{n.name}</span>
                  <NameChip name={n.name} rec={checks[n.name.toLowerCase()]} onCheck={onCheck} checking={checking} compact />
                  {onChoose && <button className="chip ml-auto" onClick={() => onChoose(n)}><Check size={12} className="mr-1" />Use this</button>}
                </div>
                {n.why && <p className="text-xs text-ink-500 mt-1">{n.why}</p>}
              </li>
            ))}
          </ul>
        </div>
      ))}

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (extra.trim()) { onCheck([extra.trim()]); setExtra(''); } }}>
        <label className="sr-only" htmlFor="tm-extra">Check another name</label>
        <input id="tm-extra" className="input" placeholder="Check any other name…" value={extra} onChange={(e) => setExtra(e.target.value)} />
        <button className="btn-gold" disabled={!!checking || !extra.trim()}>Check</button>
      </form>
      {checking && <Spinner label={`Searching USPTO for ${checking}…`} />}

      {(project.trademark_checks ?? []).length > 0 && (
        <div>
          <p className="label mb-2">Trademark research log</p>
          <ul className="space-y-3">
            {[...project.trademark_checks].reverse().map((r) => <TrademarkCard key={r.name + r.searched_at} r={r} />)}
          </ul>
        </div>
      )}
    </div>
  );
}

function NameChip({ name, rec, onCheck, checking, compact }) {
  const [label, cls] = rec ? RISK[rec.risk] ?? RISK.unknown : [];
  return (
    <span className="inline-flex items-center gap-1">
      {!compact && <span className="chip">{name}</span>}
      {rec ? <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cls}`}>{label}</span>
        : <button className="chip text-[11px]" disabled={!!checking} onClick={() => onCheck([name])}><ScanSearch size={12} className="mr-1" />Check</button>}
    </span>
  );
}

function TrademarkCard({ r }) {
  const [label, cls] = RISK[r.risk] ?? RISK.unknown;
  return (
    <li className="rounded-brand border border-ink p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <b className="text-base">{r.name}</b>
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cls}`}>{label}</span>
        <span className="text-xs text-ink-500 ml-auto">{r.jurisdiction} · {r.source} · {new Date(r.searched_at).toLocaleString()}</span>
      </div>
      <p className="mt-2">{r.risk_summary}</p>
      {r.conflicts?.length > 0 && (
        <ul className="mt-2 space-y-1">
          {r.conflicts.map((c) => (
            <li key={(c.serial || '') + c.wordmark} className="text-xs">
              <b>{c.wordmark}</b> · {c.status}{c.classes?.length ? ` · class ${c.classes.join(', ')}` : ''}{c.owner ? ` · ${c.owner}` : ''} · similarity {Math.round(c.similarity * 100)}%
              {c.url && <a className="ml-1 underline inline-flex items-center gap-0.5" href={c.url} target="_blank" rel="noreferrer">USPTO record <ExternalLink size={10} /></a>}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {r.manual_links?.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer" className="chip text-[11px]">{l.label}<ExternalLink size={10} className="ml-1" /></a>)}
      </div>
      <p className="mt-2 text-[11px] text-ink-500">{r.disclaimer}</p>
    </li>
  );
}
