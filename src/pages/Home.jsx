import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import Spinner from '@/components/Spinner';
import Notice from '@/components/Notice';
import { APP } from '@/lib/brand';
import Masthead from '@/components/Masthead';

const STAGE_LABEL = { discovery: 'Discovery', naming: 'Naming', structure: 'Structuring', pricing: 'Pricing', review: 'Review', complete: 'Complete' };

export default function Home({ user }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const nav = useNavigate();

  useEffect(() => {
    base44.entities.OfferProject.filter({ created_by_id: user.id, archived: false }, '-updated_date', 50)
      .then(setItems).catch(() => { setItems([]); setError('We could not load your offers. Refresh to try again.'); });
  }, [user.id]);

  const create = async () => {
    setCreating(true);
    try {
      const p = await base44.entities.OfferProject.create({ title: 'New offer', stage: 'discovery', messages: [], archived: false });
      nav(`/offer/${p.id}`);
    } catch { setError('Could not start a new offer. Please try again.'); setCreating(false); }
  };
  const archive = async (id) => {
    if (!confirm('Remove this offer from your list?')) return;
    await base44.entities.OfferProject.update(id, { archived: true });
    setItems((xs) => xs.filter((x) => x.id !== id));
  };

  return (
    <>
      <Masthead eyebrow="Speak Your Way To Cash® · Virtual Coach" title={APP.name}>
        <p className="max-w-2xl text-base sm:text-lg font-light text-white/90">Tell your coach what you sell and who you serve. Talk it out or type it — your coach will name your offer and every component, structure it, check the names, and price it for profit.</p>
        <button onClick={create} disabled={creating} className="btn-gold mt-5 text-base px-6 py-3">
          <Plus size={18} aria-hidden="true" /> {creating ? 'Starting…' : 'Start a new offer'}
        </button>
      </Masthead>
      <section className="py-8">
        <h2 className="text-3xl mb-4">Your offers</h2>
        {error && <div className="mb-4"><Notice>{error}</Notice></div>}
        {!items ? <Spinner /> : items.length === 0 ? (
          <p className="text-ink-500">No offers yet. Start one above — it takes about ten minutes of conversation.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <li key={p.id} className="card p-5 flex flex-col">
                <p className="label">{STAGE_LABEL[p.stage] ?? 'Discovery'}</p>
                <h3 className="font-display font-black uppercase text-2xl mt-1 leading-tight">{p.offer?.name || p.title}</h3>
                {p.offer?.one_liner && <p className="mt-2 text-sm text-ink-600 line-clamp-3">{p.offer.one_liner}</p>}
                <div className="mt-auto pt-4 flex items-center justify-between">
                  <span className="text-xs text-ink-400">Updated {new Date(p.updated_date).toLocaleDateString()}</span>
                  <div className="flex gap-2">
                    <button onClick={() => archive(p.id)} className="btn-ghost px-2 py-1.5" aria-label={`Remove ${p.title}`}><Trash2 size={14} /></button>
                    <Link to={`/offer/${p.id}`} className="btn-gold px-3 py-1.5">Continue <ArrowRight size={14} aria-hidden="true" /></Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
