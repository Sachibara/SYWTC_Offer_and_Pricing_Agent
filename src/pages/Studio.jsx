import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Copy, Download, Printer, MessageSquare, LayoutList } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import ChatPanel from '@/components/ChatPanel';
import OfferBlueprint from '@/components/OfferBlueprint';
import NamesPanel from '@/components/NamesPanel';
import PricingPanel from '@/components/PricingPanel';
import Spinner from '@/components/Spinner';
import Notice from '@/components/Notice';
import { callFunction } from '@/lib/api';
import { offerToMarkdown } from '@/lib/offerMarkdown';
import { download, copyText, safeFile } from '@/lib/export';

const STAGES = ['discovery', 'naming', 'structure', 'pricing', 'review', 'complete'];
const TABS = [['blueprint', 'Blueprint'], ['names', 'Names & trademarks'], ['pricing', 'Pricing']];

const Welcome = () => (
  <div className="max-w-xl mx-auto text-center py-8">
    <p className="subhead text-gold-600">Let&apos;s build your offer</p>
    <h2 className="text-4xl mt-2">What do you sell — and who do you sell it to?</h2>
    <p className="mt-3 text-sm text-ink-600">Talk to me like you&apos;d talk to a coach. Tell me what you do, who you help, the result they get, and what&apos;s included. Messy is fine — I&apos;ll ask follow-up questions one at a time.</p>
  </div>
);
const STARTERS = [
  'I help corporate HR teams reduce burnout with workshops and coaching',
  'I sell a 6-week group program for new real estate agents',
  'I have a course but I think it’s underpriced',
];

export default function Studio() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('blueprint');
  const [mobileView, setMobileView] = useState('chat');
  const [optimistic, setOptimistic] = useState(null);
  const [flash, setFlash] = useState(null);

  useEffect(() => {
    base44.entities.OfferProject.get(id).then(setProject).catch(() => setError('We could not open this offer. It may have been removed.'));
  }, [id]);

  const send = useCallback(async (message) => {
    setBusy(true); setError(null); setOptimistic(message);
    try {
      const r = await callFunction('offerCoach', { project_id: id, message });
      setProject(r.project);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); setOptimistic(null); }
  }, [id]);

  const check = useCallback(async (names) => {
    setChecking(names.join(', ')); setError(null); setTab('names');
    try { const r = await callFunction('trademarkSearch', { project_id: id, names }); setProject(r.project); }
    catch (e) { setError(e.message); }
    finally { setChecking(null); }
  }, [id]);

  const choose = (n) => send(n.for && n.for !== 'offer' ? `Let's use "${n.name}" for ${n.for}.` : `Let's go with "${n.name}" as the offer name.`);
  const exportMd = () => download(`${safeFile(project.offer?.name || project.title)}.md`, offerToMarkdown(project));
  const copyMd = async () => setFlash((await copyText(offerToMarkdown(project))) ? 'Copied to clipboard' : 'Copy failed — use Download instead');

  if (error && !project) return <div className="mx-auto max-w-3xl p-6"><Notice>{error}</Notice><Link to="/" className="btn-ghost mt-4">Back</Link></div>;
  if (!project) return <div className="p-10 grid place-items-center"><Spinner /></div>;

  const messages = optimistic ? [...(project.messages ?? []), { role: 'user', content: optimistic }] : project.messages ?? [];
  const stageIdx = Math.max(0, STAGES.indexOf(project.stage));

  return (
    <div className="py-2">
      <div className="flex flex-wrap items-center gap-3 py-3 no-print">
        <Link to="/" className="btn-ghost px-2 py-1.5" aria-label="Back to my offers"><ArrowLeft size={16} /></Link>
        <h1 className="text-2xl sm:text-3xl truncate max-w-[60vw]">{project.offer?.name || project.title}</h1>
        <ol className="hidden md:flex items-center gap-1 ml-auto" aria-label="Progress">
          {STAGES.map((s, i) => (
            <li key={s} className={`subhead text-[10px] px-2 py-1 rounded ${i === stageIdx ? 'bg-gold text-ink' : i < stageIdx ? 'text-ink' : 'text-ink-300'}`} aria-current={i === stageIdx ? 'step' : undefined}>{s}</li>
          ))}
        </ol>
      </div>

      <div className="md:hidden flex border-y border-ink-100 no-print" role="tablist">
        {[['chat', 'Coach', MessageSquare], ['plan', 'Blueprint', LayoutList]].map(([k, l, Icon]) => (
          <button key={k} role="tab" aria-selected={mobileView === k} onClick={() => setMobileView(k)} className={`flex-1 py-2.5 text-sm inline-flex items-center justify-center gap-1.5 ${mobileView === k ? 'border-b-2 border-gold font-semibold' : 'text-ink-500'}`}><Icon size={15} />{l}</button>
        ))}
      </div>

      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-0 md:gap-4">
        <div className={`card h-[70dvh] min-h-[460px]  ${mobileView === 'chat' ? '' : 'hidden md:block'} no-print`}>
          <ChatPanel
            messages={messages} suggested={project.messages?.length ? project.suggested_replies : STARTERS}
            onSend={send} busy={busy} error={error} onDismissError={() => setError(null)}
            placeholder="Tell your coach about your offer…" emptyState={<Welcome />}
          />
        </div>

        <aside className={`card md:h-[70dvh] md:min-h-[460px] flex flex-col  ${mobileView === 'plan' ? '' : 'hidden md:flex'}`} aria-label="Offer blueprint">
          <div className="flex items-center border-b border-ink-100 px-2 no-print overflow-x-auto" role="tablist">
            {TABS.map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`px-3 py-3 text-sm whitespace-nowrap ${tab === k ? 'border-b-2 border-gold font-semibold' : 'text-ink-500 hover:text-ink'}`}>{l}</button>
            ))}
            <div className="ml-auto flex gap-1 pl-2">
              <button onClick={copyMd} className="btn-ghost px-2 py-1.5" title="Copy as text" aria-label="Copy offer"><Copy size={15} /></button>
              <button onClick={exportMd} className="btn-ghost px-2 py-1.5" title="Download Markdown" aria-label="Download offer"><Download size={15} /></button>
              <button onClick={() => window.print()} className="btn-ghost px-2 py-1.5" title="Print or save as PDF" aria-label="Print offer"><Printer size={15} /></button>
            </div>
          </div>
          {flash && <div className="px-4 pt-3"><Notice kind="info" onClose={() => setFlash(null)}>{flash}</Notice></div>}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {tab === 'blueprint' && <OfferBlueprint offer={project.offer} />}
            {tab === 'names' && <NamesPanel project={project} onCheck={check} checking={checking} onChoose={choose} />}
            {tab === 'pricing' && <PricingPanel offer={project.offer} profile={project.business_profile} />}
          </div>
        </aside>
      </div>
    </div>
  );
}
